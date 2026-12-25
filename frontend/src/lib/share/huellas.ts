// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { MatiasDatabase } from "@matias/local-db";
import type { Group } from "../exercise-data";
import { generalTrend, loadBody, loadConsistency, loadOverview, loadTotals, setsSoFar, type HeatDay, type OverviewRow, type Point, type Range } from "../progress-data";
import { loadRoutine, type RoutineView } from "../routine-data";
import { formatDate } from "../workout-text";

const t = es.share.huellas;
const MIN_WEEKS = 2;
const MIN_SETS = 30;
const MIN_PERCENT = 1;
const MIN_BODY_KG = 0.5;
/** Dos semanas: con menos, un cambio de peso es agua y uno de fuerza, un buen día. */
const MIN_DAYS = 14;
const DAY_MS = 86_400_000;
const MAX_BARS = 5;
const MAX_FACTS = 3;

export type HuellaKind = keyof typeof t.names;
export type Fact = { value: string; label: string };
/** `ends`: lo que dicen la primera marca y la última. El peso corporal no las lleva (REQ-SHARE-4). */
export type Art =
  | { type: "week"; days: Array<{ letter: string; workout: boolean }> }
  | { type: "calendar"; weeks: HeatDay[][]; most: number }
  | { type: "line"; points: Point[]; ends?: [string, string] }
  | { type: "bars"; bars: Array<{ label: string; value: number }> };
/** `crossings`: los cruces de la trenza, uno por entreno. */
export type Huella = { kind: HuellaKind; value: string; phrase: string; note?: string; period: string; art: Art; facts: Fact[]; crossings: number };
export type Input = {
  today: string; part: Group | null; streak: number; sessions: number; sets: number; rows: OverviewRow[]; body: Point[];
  calendar: { weeks: HeatDay[][]; most: number } | null; routine: Pick<RoutineView, "name" | "days"> | null;
};

const daysOf = (points: Point[]) => (points.length < 2 ? 0 : Math.round((Date.parse(points.at(-1)!.date) - Date.parse(points[0]!.date)) / DAY_MS));
/** El tiempo que de verdad hay entre el primer dato y el último (REQ-SHARE-2). */
const spanText = (days: number) => (days < MIN_DAYS ? interpolate(t.span.days, { n: Math.max(1, days) }) : interpolate(t.span.weeks, { n: Math.round(days / 7) }));
const kg = (value: number) => `${formatNumber(Math.round(value * 10) / 10)} ${es.app.units.KG}`;
const signed = (value: number, unit: string) => `${value > 0 ? "+" : "−"}${formatNumber(Math.abs(Math.round(value * 10) / 10))} ${unit}`;

const periodOf = (points: Point[]) => interpolate(t.period, { from: formatDate(points[0]!.date), to: formatDate(points.at(-1)!.date) });
const sum = (points: Point[]) => points.reduce((total, p) => total + p.value, 0);

/** Un 1 suelto no presume nada, y las etiquetas van en plural. */
const several = (facts: Array<[number, string, HuellaKind?]>, kind: HuellaKind): Fact[] =>
  facts.filter(([n, , of]) => n > 1 && of !== kind).slice(0, MAX_FACTS).map(([n, label]) => ({ value: formatNumber(n), label }));

/** Lo que más se trabajó: partes del cuerpo o, si es una sola, sus ejercicios. Con un solo ejercicio no hay qué comparar: van las series que se suman. */
function setsArt(rows: OverviewRow[], today: string): Art {
  const part = new Set(rows.map((r) => r.group)).size === 1;
  const byLabel = new Map<string, number>();
  for (const r of rows) { const label = part ? r.name : es.exercises.groups[r.group]; byLabel.set(label, (byLabel.get(label) ?? 0) + sum(r.days)); }
  const bars = [...byLabel].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, MAX_BARS);
  return bars.length > 1 ? { type: "bars", bars } : { type: "line", points: setsSoFar(rows, today) };
}

/** Solo lo que los datos ya permiten decir, de lo más propio a lo más privado. */
export function huellasFrom({ today, part, streak, sessions, sets, rows, body, calendar, routine }: Input): Huella[] {
  const found: Huella[] = [];
  const partName = part && es.exercises.groups[part].toLowerCase();
  const add = (huella: Omit<Huella, "crossings" | "facts"> & { facts?: Fact[] }) =>
    found.push({ facts: several([[sessions, t.facts.sessions], [sets, t.facts.sets, "SETS"], [streak, t.facts.weeks, "WEEKS"], [rows.length, t.facts.exercises]], huella.kind), ...huella, crossings: sessions });

  const workouts = routine?.days.filter((d) => d.kind === "WORKOUT") ?? [];
  const items = workouts.flatMap((d) => d.items);
  if (routine && items.length > 0) add({
    kind: "ROUTINE", value: t.routine, phrase: routine.name, period: formatDate(today, "full"),
    art: { type: "week", days: es.app.daysShort.map((letter, i) => ({ letter, workout: workouts.some((d) => d.dayOfWeek === i + 1) })) },
    facts: several([[workouts.length, t.facts.days], [items.length, t.facts.exercises], [items.reduce((total, { plan }) => total + plan.sets, 0), t.facts.weeklySets]], "ROUTINE"),
  });
  if (streak >= MIN_WEEKS && calendar) add({ kind: "WEEKS", value: String(streak), phrase: t.weeks, period: formatDate(today, "full"), art: { type: "calendar", ...calendar } });

  const trend = generalTrend(rows);
  const gain = trend.at(-1)?.value ?? 0;
  if (gain >= MIN_PERCENT && daysOf(trend) >= MIN_DAYS) add({ kind: "STRENGTH", value: `+${formatNumber(Math.round(gain))} %`, phrase: interpolate(partName ? t.strengthOf : t.strength, { part: partName ?? "", span: spanText(daysOf(trend)) }), period: periodOf(trend), art: { type: "line", points: trend } });

  const best = rows
    .filter((r) => r.unit === "KG" && r.points[0]!.value > 0 && daysOf(r.points) >= MIN_DAYS)
    .map((r) => ({ row: r, change: r.points.at(-1)!.value - r.points[0]!.value }))
    .sort((a, b) => b.change / b.row.points[0]!.value - a.change / a.row.points[0]!.value)[0];
  if (best && best.change >= 1) add({ kind: "LIFT", value: signed(best.change, es.app.units.KG), phrase: interpolate(t.lift, { exercise: best.row.name.toLowerCase(), span: spanText(daysOf(best.row.points)) }), note: t.estimated, period: periodOf(best.row.points), art: { type: "line", points: best.row.points, ends: [kg(best.row.points[0]!.value), kg(best.row.points.at(-1)!.value)] } });

  const days = rows.flatMap((r) => r.days).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (sets >= MIN_SETS && days.length > 0) add({ kind: "SETS", value: formatNumber(sets), phrase: interpolate(partName ? t.setsOf : t.sets, { part: partName ?? "", span: spanText(daysOf(days)) }), period: periodOf(days), art: setsArt(rows, today) });

  const change = body.length < 3 ? 0 : body.at(-1)!.value - body[0]!.value;
  if (Math.abs(change) >= MIN_BODY_KG && daysOf(body) >= MIN_DAYS) add({ kind: "BODY", value: signed(change, es.app.units.KG), phrase: interpolate(t.body, { span: spanText(daysOf(body)) }), period: periodOf(body), art: { type: "line", points: body } });
  return found;
}

export async function loadHuellas(db: MatiasDatabase, input: { today: string; range: Range; part: Group | null }): Promise<Huella[]> {
  const { today, part } = input;
  const [consistency, all, body, totals, routine] = await Promise.all([loadConsistency(db, today), loadOverview(db, input), loadBody(db, input), loadTotals(db, input), loadRoutine(db)]);
  const rows = part ? all.filter((r) => r.group === part) : all;
  const days = rows.flatMap((r) => r.days);
  return huellasFrom({
    today, part, rows, routine, body: body.average, streak: consistency?.streak ?? 0,
    calendar: consistency && { weeks: consistency.weeks, most: consistency.mostSets },
    ...(part ? { sessions: new Set(days.map((d) => d.date)).size, sets: sum(days) } : totals),
  });
}
