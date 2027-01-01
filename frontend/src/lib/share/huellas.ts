// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { estimateOneRepMax, plateBreakdown, toKg, type WeightUnit } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { TYPICAL_BARBELL, type MatiasDatabase } from "@matias/local-db";
import { GROUP_NAMES, groupOf, primaryOf, type Group } from "../exercise-data";
import { generalTrend, loadHeaviestBar, loadHistory, loadSession, loadBody, loadConsistency, loadOverview, setsSoFar, type HeaviestBar, type OverviewRow, type Point, type Range } from "../progress-data";
import type { RoutineView } from "../routine-data";
import { formatDate } from "../workout-text";
import { effortOf, type Mark } from "./paw-print";
import { counted, listOf } from "./routine-lines";

const t = es.share.huellas;
const MIN_WEEKS = 2;
const MIN_SETS = 20;
const MIN_PERCENT = 1;
const MIN_BODY_KG = 0.5;
/** Dos semanas: con menos, un cambio de peso es agua y uno de fuerza, un buen día. */
const MIN_DAYS = 14;
const DAY_MS = 86_400_000;
const MAX_BARS = 5;
const MAX_FACTS = 3;

export type HuellaKind = keyof typeof t.names;
type WeekDay = { letter: string; workout: boolean; text: string; count: string };
type BestSet = { exercise: string; weight: number; unit: WeightUnit; reps: number };
export type LastWorkout = { title: string | null; date: string; minutes: number; marks: Mark[]; best: BestSet | null };
export type Fact = { value: string; label: string };
/** `ends`: lo que dicen la primera marca y la última. El peso corporal no las lleva (REQ-SHARE-4). */
export type Art =
  | { type: "week"; days: WeekDay[] }
  | { type: "print"; marks: Mark[]; seed: string }
  | { type: "bar"; plates: number[]; unit: WeightUnit }
  | { type: "trail"; weeks: number }
  | { type: "line"; points: Point[]; ends?: [string, string] }
  | { type: "bars"; bars: Array<{ label: string; value: number }> };
/** `crossings`: los cruces de la trenza, uno por entreno. */
export type Huella = { kind: HuellaKind; value: string; phrase: string; note?: string; period: string; art: Art; facts: Fact[]; crossings: number };
export type Input = {
  today: string; part: Group | null; streak: number; sessions: number; sets: number; rows: OverviewRow[]; body: Point[];
  last: LastWorkout | null; bar: HeaviestBar | null; seed: string;
};

const daysOf = (points: Point[]) => (points.length < 2 ? 0 : Math.round((Date.parse(points.at(-1)!.date) - Date.parse(points[0]!.date)) / DAY_MS));
/** Los días que abarcan los datos, con el primero y el último: del 26 al 31 son 6. `daysOf` es la distancia, la de «hace 5 días». */
const daysCovered = (points: Point[]) => daysOf(points) + 1;
/** El tiempo que de verdad hay entre el primer dato y el último (REQ-SHARE-2). */
const spanText = (days: number) => (days < MIN_DAYS ? counted(Math.max(1, days), es.share.routine.dayCount) : interpolate(t.spanWeeks, { n: Math.round(days / 7) }));
const kg = (value: number) => `${formatNumber(Math.round(value * 10) / 10)} ${es.app.units.KG}`;
const signed = (value: number, unit: string) => `${value > 0 ? "+" : "−"}${formatNumber(Math.abs(Math.round(value * 10) / 10))} ${unit}`;

const weightText = ({ weight, unit }: { weight: number; unit: WeightUnit }) => `${formatNumber(weight)} ${es.app.units[unit]}`;
/** shortcut: supone barra olímpica y todos los discos típicos; si no cuadra no se dibuja. Leer el gimnasio si alguien usa otra barra. */
const platesOf = ({ weight, unit }: { weight: number; unit: WeightUnit }) =>
  plateBreakdown(weight, { ...TYPICAL_BARBELL[unit], plates: [...TYPICAL_BARBELL[unit].plates, ...(unit === "KG" ? [1.25, 25] : [])] });
const periodOf = (points: Point[]) => interpolate(t.period, { from: formatDate(points[0]!.date), to: formatDate(points.at(-1)!.date) });
const sum = (points: Point[]) => points.reduce((total, p) => total + p.value, 0);

/** Un 1 suelto no presume nada, y las etiquetas van en plural. */
const several = (facts: Array<[number, string, HuellaKind?]>, kind: HuellaKind): Fact[] =>
  facts.filter(([n, , of]) => n > 1 && of !== kind).slice(0, MAX_FACTS).map(([n, label]) => ({ value: formatNumber(n), label }));

/** Series sumadas por etiqueta, de más a menos. */
function setsBy(rows: OverviewRow[], labelOf: (row: OverviewRow) => string): Array<{ label: string; value: number }> {
  const byLabel = new Map<string, number>();
  for (const r of rows) byLabel.set(labelOf(r), (byLabel.get(labelOf(r)) ?? 0) + sum(r.days));
  return [...byLabel].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}
const groupLabel = (row: OverviewRow) => es.exercises.groups[row.group];

function setsPhrase(rows: OverviewRow[], sessions: number, partName: string | null): string {
  const workouts = counted(sessions, t.workoutCount);
  if (partName) return interpolate(t.setsOf, { parts: partName, workouts });
  const groups = setsBy(rows, groupLabel);
  const top = groups.filter((g) => g.value === groups[0]!.value);
  const text = groups.length === 1 ? t.setsSingle : top.length === groups.length ? t.setsEven : t.sets;
  return interpolate(text, { workouts, parts: listOf(top.map((g) => g.label.toLowerCase())) });
}

/** Lo que más se trabajó: partes del cuerpo o, si es una sola, sus ejercicios. Con un solo ejercicio no hay qué comparar: van las series que se suman. */
function setsArt(rows: OverviewRow[], today: string): Art {
  const part = new Set(rows.map((r) => r.group)).size === 1;
  const all = setsBy(rows, part ? (r) => r.name : groupLabel);
  // Lo que no cabe se junta al final: las barras siempre suman la cifra grande.
  // Si solo sobra una, va con su nombre: ocupa lo mismo que «Otros» y dice más.
  const rest = all.slice(MAX_BARS);
  const bars = rest.length < 2 ? all : [...all.slice(0, MAX_BARS), { label: t.others, value: rest.reduce((total, b) => total + b.value, 0) }];
  return bars.length > 1 ? { type: "bars", bars } : { type: "line", points: setsSoFar(rows, today) };
}

/** Solo lo que los datos ya permiten decir, de lo más propio a lo más privado. */
export function huellasFrom({ today, part, streak, sessions, sets, rows, body, last, bar, seed }: Input): Huella[] {
  const found: Huella[] = [];
  const partName = part && es.exercises.groups[part].toLowerCase();
  // Por parte del cuerpo y ejercicio: en meses de datos, cada uno se ve como una franja y no como ruido.
  const marks = [...rows].sort((a, b) => GROUP_NAMES.indexOf(a.group) - GROUP_NAMES.indexOf(b.group)).flatMap((r) => r.days.flatMap((d) => d.sets.map((set) => ({ group: r.group, exercise: r.name, ...set }))));
  const add = (huella: Omit<Huella, "crossings" | "facts"> & { facts?: Fact[] }) =>
    found.push({ facts: several([[sessions, t.facts.sessions, "PRINT"], [sets, t.facts.sets, "SETS"], [streak, t.facts.weeks, "WEEKS"], [rows.length, t.facts.exercises]], huella.kind), ...huella, crossings: sessions });

  const days = rows.flatMap((r) => r.days).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (sessions > 1 && marks.length > 0) add({ kind: "PRINT", value: formatNumber(sessions), phrase: interpolate(t.print, { span: spanText(daysCovered(days)) }), period: periodOf(days), art: { type: "print", marks, seed } });
  if (last) add({
    kind: "WORKOUT", value: last.title ?? counted(last.marks.length, es.share.routine.setCount), phrase: last.best ? interpolate(t.workout, { set: `${weightText(last.best)} × ${last.best.reps}`, exercise: last.best.exercise.toLowerCase() }) : t.workoutPlain,
    period: formatDate(last.date, "full"), art: { type: "print", marks: last.marks, seed },
    facts: several([[last.title ? last.marks.length : 0, t.facts.sets], [new Set(last.marks.map((m) => m.exercise)).size, t.facts.exercises], [last.minutes, t.facts.minutes]], "WORKOUT"),
  });
  const plates = bar && platesOf(bar);
  if (bar && plates) add({ kind: "BAR", value: weightText(bar), phrase: interpolate(bar.reps === 1 ? t.barOnce : t.bar, { reps: bar.reps, exercise: bar.exercise.toLowerCase() }), period: formatDate(bar.date, "full"), art: { type: "bar", plates, unit: bar.unit } });
  if (streak >= MIN_WEEKS) add({ kind: "WEEKS", value: String(streak), phrase: t.weeks, period: formatDate(today, "full"), art: { type: "trail", weeks: streak } });

  const trend = generalTrend(rows);
  const gain = trend.at(-1)?.value ?? 0;
  if (gain >= MIN_PERCENT && daysOf(trend) >= MIN_DAYS) add({ kind: "STRENGTH", value: `+${formatNumber(Math.round(gain))} %`, phrase: interpolate(partName ? t.strengthOf : t.strength, { part: partName ?? "", span: spanText(daysOf(trend)) }), period: periodOf(trend), art: { type: "line", points: trend } });

  const best = rows
    .filter((r) => r.unit === "KG" && (r.points[0]?.value ?? 0) > 0 && daysOf(r.points) >= MIN_DAYS)
    .map((r) => ({ row: r, change: r.points.at(-1)!.value - r.points[0]!.value }))
    .sort((a, b) => b.change / b.row.points[0]!.value - a.change / a.row.points[0]!.value)[0];
  if (best && best.change >= 1) add({ kind: "LIFT", value: signed(best.change, es.app.units.KG), phrase: interpolate(t.lift, { exercise: best.row.name.toLowerCase(), span: spanText(daysOf(best.row.points)) }), note: t.estimated, period: periodOf(best.row.points), art: { type: "line", points: best.row.points, ends: [kg(best.row.points[0]!.value), kg(best.row.points.at(-1)!.value)] } });

  if (sets >= MIN_SETS && days.length > 0) add({ kind: "SETS", value: formatNumber(sets), phrase: setsPhrase(rows, sessions, partName), period: periodOf(days), art: setsArt(rows, today),
    // Los entrenos ya van en la frase.
    facts: several([[streak, t.facts.weeks], [rows.length, t.facts.exercises]], "SETS") });

  const change = body.length < 3 ? 0 : body.at(-1)!.value - body[0]!.value;
  if (Math.abs(change) >= MIN_BODY_KG && daysOf(body) >= MIN_DAYS) add({ kind: "BODY", value: signed(change, es.app.units.KG), phrase: interpolate(t.body, { span: spanText(daysOf(body)) }), period: periodOf(body), art: { type: "line", points: body } });
  return found;
}

/** El último entreno del periodo, con el orden en que se hizo: de ahí sale su dibujo. */
async function loadLast(db: MatiasDatabase, input: { today: string; range: Range }, groups: Map<string, Group>): Promise<LastWorkout | null> {
  const row = (await loadHistory(db, { ...input, limit: 1 })).rows[0];
  const detail = row && (await loadSession(db, row.session.id));
  if (!row || !detail) return null;
  const sets = detail.groups.flatMap((g) => g.sets.filter((s) => s.side !== "RIGHT").map((set) => ({ set, name: g.name, group: groups.get(g.exerciseId) })))
    .sort((a, b) => (a.set.performedAt < b.set.performedAt ? -1 : 1));
  if (sets.length === 0) return null;
  // La mejor es la de mayor máximo estimado: así un peso alto con pocas repeticiones no siempre gana.
  const best = sets.filter(({ set }) => set.weight > 0 && (set.reps ?? 0) > 0)
    .sort((a, b) => estimateOneRepMax(toKg(b.set.weight, b.set.unit), b.set.reps!) - estimateOneRepMax(toKg(a.set.weight, a.set.unit), a.set.reps!))[0];
  return {
    title: row.title, date: row.session.localDate,
    minutes: Math.round((Date.parse(sets.at(-1)!.set.performedAt) - Date.parse(sets[0]!.set.performedAt)) / 60_000),
    marks: sets.flatMap(({ set, name, group }) => (group ? [{ group, exercise: name, ...effortOf(set) }] : [])),
    best: best ? { exercise: best.name, weight: best.set.weight, unit: best.set.unit, reps: best.set.reps! } : null,
  };
}

export async function loadHuellas(db: MatiasDatabase, input: { today: string; range: Range; part: Group | null }): Promise<Huella[]> {
  const { today, part } = input;
  const [consistency, all, body, bar] = await Promise.all([loadConsistency(db, today), loadOverview(db, input), loadBody(db, input), loadHeaviestBar(db, input)]);
  const rows = part ? all.filter((r) => r.group === part) : all;
  const days = rows.flatMap((r) => r.days);
  // El primer entreno de todos, no solo del periodo: es lo que hace propio el dibujo.
  const first = await db.table<{ id: string }, string>("workoutSession").orderBy("localDate").first();
  return huellasFrom({
    seed: first?.id ?? "", today, part, rows, bar, body: body.average, streak: consistency?.streak ?? 0,
    last: await loadLast(db, input, new Map(all.map((r) => [r.id, r.group]))),
    // De las mismas filas que se dibujan: con un entreno abierto, otra consulta daría otro total.
    sessions: new Set(days.map((d) => d.sessionId)).size, sets: sum(days),
  });
}

/** La semana de la rutina, para compartirla desde Rutinas (REQ-SHARE-8). `null` si aún no tiene ejercicios. */
export function routineHuella(routine: Pick<RoutineView, "name" | "days">, today: string): Huella | null {
  if (!routine.days.some((d) => d.kind === "WORKOUT" && d.items.length > 0)) return null;
  const r = es.share.routine;
  const days = es.app.daysShort.map((letter, i): WeekDay => {
    const day = routine.days.find((d) => d.dayOfWeek === i + 1);
    if (!day || day.kind === "REST") return { letter, workout: false, text: r.restDay, count: "" };
    const parts = [...new Set(day.items.map(({ exercise }) => es.exercises.groups[groupOf(primaryOf(exercise)[0]!)]))];
    const n = day.items.length;
    return { letter, workout: true, text: day.title || parts.slice(0, 3).join(", ") || es.app.days[i]!, count: n === 0 ? "" : n === 1 ? r.countOne : interpolate(r.count, { n }) };
  });
  return { kind: "ROUTINE", value: r.slogan, phrase: routine.name, period: formatDate(today, "full"), art: { type: "week", days }, facts: [], crossings: 0 };
}
