// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { MatiasDatabase } from "@matias/local-db";
import { primaryOf } from "../exercise-data";
import { loadBody, loadConsistency, loadOverview, loadTotals, metWeeks, type Point, type Range } from "../progress-data";
import { loadRoutine, type RoutineView } from "../routine-data";
import { formatDate, planText, weekStart } from "../workout-text";
import { fileName, Sheets, type Cell, type Made } from "./document";

const t = es.share;
const MAX_WEIGHT_ROWS = 16;
const oneDecimal = (value: number) => formatNumber(Math.round(value * 10) / 10);
const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${oneDecimal(Math.abs(value))}`;

export type Part = keyof typeof t.report.parts;

function writeDays(sheets: Sheets, routine: RoutineView) {
  const columns = t.routine.columns;
  const list = (days: RoutineView["days"]) => days.map((d) => es.app.days[d.dayOfWeek - 1]!.toLowerCase()).join(", ");
  const workouts = routine.days.filter((d) => d.kind === "WORKOUT");
  for (const day of workouts.filter((d) => d.items.length > 0)) {
    const name = es.app.days[day.dayOfWeek - 1]!;
    sheets.heading(day.title ? `${name} · ${day.title}` : name, 60, "day");
    sheets.table([columns.exercise, columns.plan, columns.scheme], day.items.map(({ plan, exercise }): Cell[] => [
      { text: exercise.name, style: "strong", note: [primaryOf(exercise).map((m) => es.routines.muscles[m]).join(", "), plan.note].filter(Boolean).join(". ") },
      { text: planText({ sets: plan.sets, repRange: { min: plan.repMin, max: plan.repMax }, measure: exercise.measure }) },
      { text: es.routines.schemes[plan.setScheme], muted: true, note: plan.setScheme === "TOP_SET_BACKOFF" ? interpolate(es.routines.schemeHelp.TOP_SET_BACKOFF, { percent: plan.backoffPercent }) : undefined },
    ]), [0.46, 0.27, 0.27]);
  }
  const [empty, rest] = [workouts.filter((d) => d.items.length === 0), routine.days.filter((d) => d.kind === "REST")];
  if (empty.length > 0) sheets.text(interpolate(t.routine.empty, { days: list(empty) }), "body", true);
  if (rest.length > 0) sheets.text(interpolate(t.routine.rest, { days: list(rest) }), "body", true);
}

/** La rutina en uso, para llevarla impresa o mandarla (REQ-SHARE-5). */
export async function routinePdf(db: MatiasDatabase, author: string | null): Promise<Made | null> {
  const routine = await loadRoutine(db);
  if (!routine) return null;
  const items = routine.days.filter((d) => d.kind === "WORKOUT").flatMap((d) => d.items);
  const sheets = await Sheets.open();
  sheets.cover(routine.name, [
    ...(author ? [interpolate(t.pdf.by, { name: author })] : []),
    interpolate(t.routine.summary, { days: routine.days.filter((d) => d.kind === "WORKOUT").length, exercises: items.length, sets: items.reduce((sum, { plan }) => sum + plan.sets, 0) }),
  ]);
  writeDays(sheets, routine);
  return sheets.finish(routine.name, fileName(t.routine.file, routine.name));
}

/** Un valor por semana y, si son muchas, repartidos de manera que siempre salgan el primero y el último. */
export function weekly(points: Point[]): Point[] {
  const weeks = [...new Map(points.map((p) => [weekStart(p.date), p])).values()];
  if (weeks.length <= MAX_WEIGHT_ROWS) return weeks;
  return Array.from({ length: MAX_WEIGHT_ROWS }, (_, i) => weeks[Math.round((i * (weeks.length - 1)) / (MAX_WEIGHT_ROWS - 1))]!);
}

/** El informe para un médico o un entrenador: solo las partes elegidas (REQ-SHARE-6). */
export async function reportPdf(db: MatiasDatabase, { today, range, parts, author }: { today: string; range: Range; parts: ReadonlySet<Part>; author: string | null }): Promise<Made> {
  const r = t.report;
  const input = { today, range };
  const [consistency, totals, rows, body, routine, sheets] = await Promise.all([
    loadConsistency(db, today), loadTotals(db, input), loadOverview(db, input), loadBody(db, input), parts.has("routine") ? loadRoutine(db) : null, Sheets.open(),
  ]);
  const dates = [...rows.flatMap((row) => row.days.map((d) => d.date)), ...(parts.has("body") ? body.average.map((p) => p.date) : [])].sort((a, b) => a.localeCompare(b));
  sheets.cover(r.heading, [...(author ? [author] : []), interpolate(r.period, { from: formatDate(dates[0] ?? today, "full"), to: formatDate(today, "full") })]);
  const weeks = consistency && metWeeks(consistency.past, input);
  sheets.tiles([
    { label: r.tiles.sessions, value: formatNumber(totals.sessions) }, { label: r.tiles.sets, value: formatNumber(totals.sets) },
    ...(weeks && weeks.of > 0 ? [{ label: r.tiles.weeks, value: interpolate(es.progress.tiles.of, { done: weeks.met, planned: weeks.of }) }] : []),
  ]);

  if (parts.has("strength")) {
    const { columns } = r.strength;
    sheets.heading(r.strength.title);
    // Un ejercicio sin marca (peso corporal sin registrar) no se inventa: se queda en sus series.
    const mark = (value: number | undefined, unit: keyof typeof r.units) => (value === undefined ? "—" : `${oneDecimal(value)} ${r.units[unit]}`);
    if (rows.length === 0) sheets.text(r.strength.none, "body", true);
    else sheets.table([columns.exercise, columns.first, columns.last, columns.change, columns.sets], [...rows].sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name, "es")).map((row): Cell[] => {
      const [first, last] = [row.points[0], row.points.at(-1)];
      return [
        { text: row.name, style: "strong", note: es.routines.muscles[row.muscle] },
        { text: mark(first?.value, row.unit), note: first && formatDate(first.date) },
        { text: mark(last?.value, row.unit), note: last && formatDate(last.date) },
        { text: first && last && first !== last && first.value > 0 ? `${signed((last.value / first.value - 1) * 100)} %` : "—" },
        { text: formatNumber(row.days.reduce((sum, d) => sum + d.value, 0)) },
      ];
    }), [0.36, 0.19, 0.19, 0.14, 0.12]);
    sheets.space(8);
  }

  if (parts.has("body")) {
    sheets.heading(r.body.title, 160);
    const [first, last] = [body.average[0], body.average.at(-1)];
    if (!first || !last) sheets.text(r.body.none, "body", true);
    else {
      sheets.text(first === last ? interpolate(r.body.one, { from: oneDecimal(first.value) }) : interpolate(r.body.summary, { from: oneDecimal(first.value), to: oneDecimal(last.value), change: signed(last.value - first.value) }));
      const phase = body.pace && body.bands.at(-1);
      if (body.pace && phase) sheets.text(interpolate(r.body.phase, { phase: es.progress.bands[body.pace.phase].toLowerCase(), date: formatDate(phase.from, "full") }));
      sheets.space(8);
      if (body.average.length > 1) sheets.chart(body.average);
      sheets.table([r.body.columns.date, r.body.columns.average], weekly(body.average).map((p): Cell[] => [{ text: formatDate(p.date, "full") }, { text: `${oneDecimal(p.value)} ${es.app.units.KG}` }]), [0.5, 0.5]);
    }
    sheets.space(8);
  }

  if (routine) {
    sheets.heading(interpolate(r.routine, { name: routine.name }), 100);
    sheets.space(4);
    writeDays(sheets, routine);
    sheets.space(16);
  }
  sheets.need(60);
  sheets.text(r.method, "small", true);
  return sheets.finish(r.heading, fileName(r.file, today));
}
