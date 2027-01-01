// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import {
  bodyWeightLookup, bodyWeightTrend, computeLongestStreak, computeStreak, computeWeekWithPauses, effectiveLoad, EXPECTED_REVIEW_DAYS, estimateOneRepMax, evaluateBodyPhase, isPausedOn, phaseWeightPace, loadKind, type LoadKind, relativeStrengthAdjusted, ALLOMETRIC_EXPONENT, STRENGTH_WINDOW_DAYS, medianChangeByWeek, relativeStrength, toKg, weeklyEffectiveSets,
  type BodyPhase, type BodyWeightTrend, type Muscle, type WeekAdherence, type PacePreferences, type WeightPace, type WeightUnit,
} from "@matias/engine";
import type { ExerciseRow, MatiasDatabase, SessionRow } from "@matias/local-db";
import Dexie from "dexie";
import { expectedFrom } from "@/lib/expected";
import { pacePreferences } from "./training-level";
import { effortOf, type Mark } from "./share/paw-print";
import { groupOf, primaryOf, type Group } from "./exercise-data";
import { shiftDate, weekStart } from "./workout-text";

export const RANGES = { "4w": 28, "12w": 84, "6m": 182, all: null } as const;
export type Range = keyof typeof RANGES;
export const HEATMAP_WEEKS = 16;

type SetRow = {
  id: string; sessionId: string; exerciseId: string; setNumber: number; side: "LEFT" | "RIGHT" | null; weight: number; unit: WeightUnit;
  reps: number | null; durationSeconds: number | null; isWarmup: boolean; performedAt: string;
};
type BodyRow = { localDate: string; weightKg: number };
type PhaseRow = { phase: BodyPhase; startedOn: string; endedOn: string | null };
type Period = { startsOn: string; endsOn: string };
export type Point = { date: string; value: number };
export type Band = { from: string; to: string; kind: BodyPhase | "DELOAD" | "PAUSE" };

const COUNTS = new Set(["COMPLETED", "INCOMPLETE", "AUTO_CLOSED"]);
const isPerGym = (e: ExerciseRow) => e.equipmentType === "MACHINE" || e.equipmentType === "CABLE";
const byDate = (a: { localDate: string }, b: { localDate: string }) => (a.localDate < b.localDate ? -1 : 1);
/** El primer día del periodo. Hoy también cuenta: 4 semanas son 28 días, no 29. */
const since = (range: Range, today: string) => (RANGES[range] === null ? "" : shiftDate(today, 1 - RANGES[range]!));
const sessionsFrom = (db: MatiasDatabase, from: string) =>
  db.table<SessionRow>("workoutSession").where("localDate").aboveOrEqual(from).toArray().then((rows) => rows.filter((s) => COUNTS.has(s.status)));
/** Desde aquí, leer la tabla entera de una vez es más rápido que pedir entreno por entreno (medido con 5 años de series). */
const WHOLE_TABLE_SESSIONS = 200;

/** Sin `anyOf` ni `filter` de Dexie: recorren fila por fila, y con años de series tardan segundos. */
async function workSets(db: MatiasDatabase, sessions: Array<{ id: string }>): Promise<SetRow[]> {
  const table = db.table<SetRow>("setEntry");
  if (sessions.length > WHOLE_TABLE_SESSIONS) {
    const ids = new Set(sessions.map((s) => s.id));
    return (await table.toArray()).filter((s) => !s.isWarmup && ids.has(s.sessionId));
  }
  return (await db.transaction("r", table, () => Promise.all(sessions.map((s) => table.where("sessionId").equals(s.id).toArray())))).flat().filter((s) => !s.isWarmup);
}

export type HeatDay = { date: string; kind: "done" | "rest" | "paused" | "empty" | "future"; sets: number; title: string | null };
export type Consistency = { weeks: HeatDay[][]; streak: number; best: number; total: number; week: WeekAdherence; excused: number; mostSets: number; past: PastWeek[] };
export type PastWeek = { weekStart: string; met: boolean; paused: boolean };

/** Constancia (DESIGN.md §8). `null` sin rutina activa: no hay plan contra el cual medir. */
export async function loadConsistency(db: MatiasDatabase, today: string): Promise<Consistency | null> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return null;
  const monday = weekStart(today);
  const [days, sessions, pauses] = await Promise.all([
    db.table<{ id: string; dayOfWeek: number; kind: string; title: string | null }>("routineDay").where("routineId").equals(routine.id).toArray(),
    sessionsFrom(db, ""),
    db.table<Period>("pausePeriod").toArray(),
  ]);
  const start = shiftDate(monday, -7 * (HEATMAP_WEEKS - 1));
  const sets = await workSets(db, sessions.filter((s) => s.localDate >= start));
  const setsBySession = new Map<string, number>();
  for (const s of sets) setsBySession.set(s.sessionId, (setsBySession.get(s.sessionId) ?? 0) + 1);
  const byDay = new Map<string, { sets: number; title: string | null }>();
  for (const s of sessions) {
    const title = days.find((d) => d.id === s.routineDayId)?.title ?? null;
    byDay.set(s.localDate, { sets: (byDay.get(s.localDate)?.sets ?? 0) + (setsBySession.get(s.id) ?? 0), title: title ?? byDay.get(s.localDate)?.title ?? null });
  }

  // shortcut: las semanas pasadas se miden con el plan de hoy; la rutina no guarda su historia de días.
  const workoutDays = days.filter((d) => d.kind === "WORKOUT").map((d) => d.dayOfWeek);
  const resting = new Set(days.filter((d) => d.kind === "REST").map((d) => d.dayOfWeek));
  const unmarked = (date: string, day: number): HeatDay["kind"] => {
    if (workoutDays.includes(day) && isPausedOn(pauses, date)) return "paused";
    if (date > today) return "future";
    return resting.has(day) ? "rest" : "empty";
  };
  const weeks = Array.from({ length: HEATMAP_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d): HeatDay => {
      const date = shiftDate(start, w * 7 + d);
      const done = byDay.get(date);
      return { date, kind: done ? "done" : unmarked(date, d + 1), sets: done?.sets ?? 0, title: done?.title ?? null };
    }));

  const dates = sessions.map((s) => s.localDate).sort((a, b) => a.localeCompare(b));
  const datesByWeek = new Map<string, string[]>();
  for (const date of dates) {
    const week = datesByWeek.get(weekStart(date));
    if (week) week.push(date);
    else datesByWeek.set(weekStart(date), [date]);
  }
  const measure = (at: string) => computeWeekWithPauses({ workoutDays, sessionDates: datesByWeek.get(at) ?? [], pauses, weekStart: at });
  const history: PastWeek[] = [];
  for (let at = dates[0] ? weekStart(dates[0]) : monday; at < monday; at = shiftDate(at, 7)) {
    const { week, paused } = measure(at);
    history.push({ weekStart: at, met: week.met, paused });
  }
  const { week, excused } = measure(monday);
  return { past: history, weeks, streak: computeStreak(history, monday), best: computeLongestStreak(history), total: sessions.length, week, excused, mostSets: Math.max(1, ...weeks.flat().map((d) => d.sets)) };
}

export type ExerciseOption = { id: string; name: string; group: Group };
/** 1RM estimado en kg, los segundos más largos o, solo con el peso del cuerpo, las repeticiones. */
export type MarkUnit = "KG" | "SECONDS" | "REPS";
export type Strength = {
  /** Los más usados primero. */
  options: ExerciseOption[];
  exercise: { id: string; name: string; unit: MarkUnit } | null;
  /** La mejor marca de cada día, en la unidad del ejercicio. */
  points: Point[];
  relative: Point[];
  needsBodyWeight: boolean;
  bands: Band[];
};

type Series = { unit: MarkUnit; points: Point[]; relative: Point[]; needsBodyWeight: boolean };

/** Mejor marca de un ejercicio por día, y dividida por el peso corporal que se tenía ese día. */
function seriesOf(exercise: ExerciseRow, sessions: SessionRow[], bySession: Map<string, SetRow[]>, bodyWeightAt: (date: string) => number | null): Series {
  // Sin carga ni fracción conocida del cuerpo, el 1RM sería 0 kg: se progresa por repeticiones.
  const bare = exercise.bodyweightFactor === null && sessions.every((s) => bySession.get(s.id)!.every((set) => set.weight === 0));
  const unit: MarkUnit = exercise.measure === "SECONDS" ? "SECONDS" : bare ? "REPS" : "KG";
  let needsBodyWeight = false;
  const points: Point[] = [];
  const relative: Point[] = [];
  // Entrenar dos veces el mismo día es un solo punto: el mejor.
  const keepBest = (list: Point[], date: string, value: number) => {
    const last = list.at(-1);
    if (last?.date === date) last.value = Math.max(last.value, value);
    else list.push({ date, value });
  };
  for (const session of sessions) {
    const own = bySession.get(session.id)!;
    if (unit !== "KG") {
      keepBest(points, session.localDate, Math.max(...own.map((s) => s.durationSeconds ?? s.reps ?? 0)));
      continue;
    }
    const bodyWeight = bodyWeightAt(session.localDate);
    const loads = own.map((s) => {
      const load = effectiveLoad({ ...exercise, exerciseId: exercise.id } as never, toKg(s.weight, s.unit), bodyWeight);
      return load === null ? null : estimateOneRepMax(load, s.reps ?? 0);
    }).filter((v): v is number => v !== null);
    if (loads.length === 0) { needsBodyWeight = true; continue; }
    const best = Math.max(...loads);
    keepBest(points, session.localDate, best);
    if (bodyWeight !== null) keepBest(relative, session.localDate, relativeStrength(best, bodyWeight));
  }
  return { unit, points, relative, needsBodyWeight };
}

export async function loadStrength(db: MatiasDatabase, input: { today: string; range: Range; exerciseId: string | null }): Promise<Strength> {
  // Solo las llaves del índice: contar usos no carga años de series.
  const keys = (await db.table("setEntry").orderBy("[exerciseId+performedAt]").keys()) as unknown as Array<[string, string]>;
  const uses = new Map<string, number>();
  for (const [id] of keys) uses.set(id, (uses.get(id) ?? 0) + 1);
  const ids = [...uses.keys()].sort((a, b) => uses.get(b)! - uses.get(a)!);
  const rows = (await db.table<ExerciseRow, string>("exercise").bulkGet(ids)).filter((e): e is ExerciseRow => e !== undefined);
  const options = rows.map((e) => ({ id: e.id, name: e.name, group: groupOf(primaryOf(e)[0]!) }));
  const exercise = rows.find((e) => e.id === input.exerciseId) ?? rows[0];
  if (!exercise) return { options, exercise: null, points: [], relative: [], needsBodyWeight: false, bands: [] };

  const [sets, body, deloads, pauses] = await Promise.all([
    db.table<SetRow>("setEntry").where("[exerciseId+performedAt]").between([exercise.id, Dexie.minKey], [exercise.id, Dexie.maxKey]).toArray(),
    db.table<BodyRow>("bodyWeightEntry").toArray(),
    db.table<Period>("deloadPeriod").toArray(),
    db.table<Period>("pausePeriod").toArray(),
  ]);
  const bySession = new Map<string, SetRow[]>();
  for (const s of sets) if (!s.isWarmup) bySession.set(s.sessionId, [...(bySession.get(s.sessionId) ?? []), s]);
  const all = (await db.table<SessionRow, string>("workoutSession").bulkGet([...bySession.keys()]))
    .filter((s): s is SessionRow => s !== undefined && s.status !== "DISCARDED").sort(byDate);
  // El mismo número en otra máquina es otra carga: solo se compara el gimnasio más reciente.
  const perGym = isPerGym(exercise);
  const from = since(input.range, input.today);
  const sessions = all.filter((s) => s.localDate >= from && (!perGym || s.gymId === all.at(-1)!.gymId));

  const { unit, points, relative, needsBodyWeight } = seriesOf(exercise, sessions, bySession, bodyWeightLookup(body));
  const bands: Band[] = [
    ...deloads.map((p) => ({ from: p.startsOn, to: p.endsOn, kind: "DELOAD" as const })),
    ...pauses.map((p) => ({ from: p.startsOn, to: p.endsOn, kind: "PAUSE" as const })),
  ];
  return { options, exercise: { id: exercise.id, name: exercise.name, unit }, points, relative, needsBodyWeight, bands };
}

export type OverviewRow = ExerciseOption & { muscle: Muscle; unit: MarkUnit; points: Point[]; /** Series de cada día y el esfuerzo de cada una. */ days: Array<Point & { sessionId: string; sets: Array<Pick<Mark, "effort" | "reps">> }> };

/** La marca de cada ejercicio del periodo: con esto se arma lo general sin volver a leer la base. `finished`: sin el entreno abierto, como los totales. */
export async function loadOverview(db: MatiasDatabase, { today, range, finished = false }: { today: string; range: Range; finished?: boolean }): Promise<OverviewRow[]> {
  const [found, body] = await Promise.all([
    // Con el entreno de hoy abierto, igual que en el detalle de un ejercicio.
    db.table<SessionRow>("workoutSession").where("localDate").aboveOrEqual(since(range, today)).toArray().then((rows) => rows.filter((s) => (finished ? COUNTS.has(s.status) : s.status !== "DISCARDED"))),
    db.table<BodyRow>("bodyWeightEntry").toArray(),
  ]);
  const sessions = found.sort(byDate);
  const bodyWeightAt = bodyWeightLookup(body);
  const byExercise = new Map<string, Map<string, SetRow[]>>();
  for (const s of await workSets(db, sessions)) {
    const own = byExercise.get(s.exerciseId) ?? new Map<string, SetRow[]>();
    byExercise.set(s.exerciseId, own.set(s.sessionId, [...(own.get(s.sessionId) ?? []), s]));
  }
  const exercises = (await db.table<ExerciseRow, string>("exercise").bulkGet([...byExercise.keys()])).filter((e): e is ExerciseRow => e !== undefined);
  return exercises.map((e) => {
    const bySession = byExercise.get(e.id)!;
    const own = sessions.filter((s) => bySession.has(s.id));
    const comparable = isPerGym(e) ? own.filter((s) => s.gymId === own.at(-1)!.gymId) : own;
    const { unit, points } = seriesOf(e, comparable, bySession, bodyWeightAt);
    const muscle = primaryOf(e)[0]!;
    return { id: e.id, name: e.name, group: groupOf(muscle), muscle, unit, points, days: own.map((s) => {
      const sets = bySession.get(s.id)!.filter((set) => set.side !== "RIGHT").map(effortOf);
      return { date: s.localDate, sessionId: s.id, value: sets.length, sets };
    }) };
  });
}

/**
 * Cambio mediano de varios ejercicios. Los kilos de ejercicios distintos nunca se suman. Va semana a semana; en
 * la primera, día a día, para no hacer esperar la línea. Vacío si nada se repitió: un 0 % ahí engaña.
 */
export function generalTrend(rows: Array<Pick<OverviewRow, "points">>): Point[] {
  const repeats = (slot: (date: string) => string) => rows.some(({ points }) => points.length > 1 && slot(points[0]!.date) !== slot(points.at(-1)!.date));
  const day = (date: string) => date;
  const [slot, step] = repeats(weekStart) ? [weekStart, 7] as const : [day, 1] as const;
  if (!repeats(slot)) return [];
  const dates = rows.flatMap((r) => r.points.map((p) => p.date)).sort((a, b) => a.localeCompare(b));
  const slots: string[] = [];
  for (let at = slot(dates[0]!); at <= dates.at(-1)!; at = shiftDate(at, step)) slots.push(at);
  const index = new Map(slots.map((s, i) => [s, i]));
  const trained = new Set(dates.map(slot));
  const table = rows.map(({ points }) => {
    const row = slots.map((): number | null => null);
    for (const p of points) { const i = index.get(slot(p.date))!; row[i] = Math.max(row[i] ?? 0, p.value); }
    return row;
  });
  return medianChangeByWeek(table).flatMap((value, i) => (value === null || (step === 1 && !trained.has(slots[i]!)) ? [] : [{ date: slots[i]!, value: Math.round(value * 10) / 10 }]));
}

/** Series acumuladas día a día hasta hoy. Empieza en cero, al menos una semana atrás: el primer día ya es una línea. */
export function setsSoFar(rows: Array<{ days: Point[] }>, today: string): Point[] {
  const byDay = new Map<string, number>();
  for (const { date, value } of rows.flatMap((r) => r.days)) byDay.set(date, (byDay.get(date) ?? 0) + value);
  const before = shiftDate([...byDay.keys()].sort((a, b) => a.localeCompare(b))[0] ?? today, -1);
  const weekAgo = shiftDate(today, -7);
  const points: Point[] = [];
  let value = 0;
  for (let date = before < weekAgo ? before : weekAgo; date <= today; date = shiftDate(date, 1)) points.push({ date, value: value += byDay.get(date) ?? 0 });
  return points;
}

export type Body = { daily: Point[]; average: Point[]; goal: number | null; trend: BodyWeightTrend; latest: BodyRow | null; bands: Band[]; expected: Point[] | null; pace: Pace | null };
/** `strengthAlert`: en definición, bajar rápido con la fuerza cayendo manda sobre el mensaje del ritmo. */
export type Pace = WeightPace & { phase: BodyPhase; strengthAlert: boolean; prefs: PacePreferences };

export async function loadBody(db: MatiasDatabase, { today, range }: { today: string; range: Range }): Promise<Body> {
  const [entries, goal, phases, prefs] = await Promise.all([
    db.table<BodyRow>("bodyWeightEntry").toArray(),
    db.table<{ targetKg: number }>("weightGoal").toCollection().first(),
    db.table<PhaseRow>("bodyPhase").orderBy("startedOn").toArray(),
    pacePreferences(db, today),
  ]);
  entries.sort(byDate);
  const from = since(range, today);
  const shown = entries.filter((e) => e.localDate >= from);
  const open = phases.find((ph) => ph.endedOn === null);
  const averageOn = bodyWeightLookup(entries);
  const trend = bodyWeightTrend(entries, goal?.targetKg ?? null, today);
  let pace: Pace | null = null;
  if (open) {
    const own = phaseWeightPace(entries, open.phase, open.startedOn, prefs, today);
    const strengthAlert = own.state === "FAST" && evaluateBodyPhase("CUT", trend, await adjustedChanges(db, entries, today)).length > 0;
    pace = { ...own, phase: open.phase, strengthAlert, prefs };
  }
  return {
    daily: shown.map((e) => ({ date: e.localDate, value: e.weightKg })),
    average: shown.map((e) => ({ date: e.localDate, value: Math.round(averageOn(e.localDate)! * 10) / 10 })),
    goal: goal?.targetKg ?? null,
    trend,
    latest: entries.at(-1) ?? null,
    expected: expectedFrom(entries, open, goal?.targetKg ?? null, from, today, prefs),
    pace,
    bands: phases.map((p) => ({ from: p.startedOn, to: p.endedOn ?? shiftDate(today, EXPECTED_REVIEW_DAYS), kind: p.phase })),
  };
}

/** % de cambio de la fuerza relativa ajustada de cada ejercicio en las últimas dos semanas. */
async function adjustedChanges(db: MatiasDatabase, entries: BodyRow[], today: string): Promise<number[]> {
  const bodyWeightAt = bodyWeightLookup(entries);
  const from = shiftDate(today, -STRENGTH_WINDOW_DAYS);
  return (await loadOverview(db, { today, range: "4w" })).flatMap(({ unit, points }) => {
    const [first, ...rest] = points.filter((p) => p.date >= from);
    const last = rest.at(-1);
    if (unit !== "KG" || !first || !last) return [];
    const adjusted = (p: Point) => relativeStrengthAdjusted(p.value, bodyWeightAt(p.date)!, ALLOMETRIC_EXPONENT);
    return [(adjusted(last) / adjusted(first) - 1) * 100];
  });
}

/** Las series efectivas de la última vez que se hizo cada ejercicio. */
export async function loadLastSets(db: MatiasDatabase): Promise<ReadonlyMap<string, SetRow[]>> {
  const sessions = await sessionsFrom(db, "");
  const startedAt = new Map(sessions.map((s) => [s.id, s.startedAt]));
  const last = new Map<string, SetRow[]>();
  for (const set of await workSets(db, sessions)) {
    const kept = last.get(set.exerciseId);
    const [at, before] = [startedAt.get(set.sessionId)!, kept && startedAt.get(kept[0]!.sessionId)!];
    if (kept && kept[0]!.sessionId === set.sessionId) kept.push(set);
    else if (!before || at > before) last.set(set.exerciseId, [set]);
  }
  return last;
}

/** Series por músculo del periodo, o de la semana de `today`. */
export async function loadMuscles(db: MatiasDatabase, { today, range }: { today: string; range: Range | "week" }): Promise<Array<{ muscle: Muscle; sets: number }>> {
  const sets = await workSets(db, await sessionsFrom(db, range === "week" ? weekStart(today) : since(range, today)));
  // Izquierda y derecha son una sola serie.
  const once = sets.filter((s) => s.side !== "RIGHT");
  const exercises = (await db.table<ExerciseRow, string>("exercise").bulkGet([...new Set(once.map((s) => s.exerciseId))])).filter((e) => e !== undefined);
  const totals = weeklyEffectiveSets(once, new Map(exercises.map((e) => [e.id, e.muscles])));
  return [...totals].map(([muscle, count]) => ({ muscle, sets: count })).sort((a, b) => b.sets - a.sets);
}

/** Semanas terminadas del periodo en las que se cumplió el plan. Una en pausa sin cumplir no cuenta ni a favor ni en contra. */
export function metWeeks(past: PastWeek[], { today, range }: { today: string; range: Range }): { met: number; of: number } {
  const from = range === "all" ? "" : weekStart(since(range, today));
  const inside = past.filter((w) => w.weekStart >= from && (w.met || !w.paused));
  return { met: inside.filter((w) => w.met).length, of: inside.length };
}

/** La proyección punteada llega como mucho a 4 semanas: más allá el ritmo de hoy no dice mucho. */
export function projectionEnd(last: Point | undefined, weeklyKg: number | null, goalDate: string | null): Point | null {
  if (!last || weeklyKg === null) return null;
  const limit = shiftDate(last.date, 28);
  const date = goalDate && goalDate < limit && goalDate > last.date ? goalDate : limit;
  const days = (Date.parse(date) - Date.parse(last.date)) / 86_400_000;
  return { date, value: Math.round((last.value + (weeklyKg * days) / 7) * 10) / 10 };
}

/** Ritmo del peso en lo que se está viendo, en kg por semana. Con menos de 3 pesajes en 2 semanas no dice nada. */
export function weeklyChange(points: Point[]): number | null {
  const [first, last] = [points[0], points.at(-1)];
  const days = first && last ? (Date.parse(last.date) - Date.parse(first.date)) / 86_400_000 : 0;
  return points.length < 3 || days < 14 ? null : ((last!.value - first!.value) / days) * 7;
}

/** Entrenos y series de trabajo del periodo. Izquierda y derecha son una sola serie. */
export async function loadTotals(db: MatiasDatabase, { today, range }: { today: string; range: Range }): Promise<{ sessions: number; sets: number }> {
  const sessions = await sessionsFrom(db, since(range, today));
  return { sessions: sessions.length, sets: (await workSets(db, sessions)).filter((s) => s.side !== "RIGHT").length };
}

export type SessionSummaryRow = { session: SessionRow; title: string | null; sets: number; exercises: string[]; muscles: Muscle[] };

export async function loadHistory(db: MatiasDatabase, input: { today: string; range: Range; limit: number }): Promise<{ rows: SessionSummaryRow[]; total: number }> {
  const sessions = (await sessionsFrom(db, since(input.range, input.today))).sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1));
  const page = sessions.slice(0, input.limit);
  const [sets, days] = await Promise.all([
    workSets(db, page),
    db.table<{ id: string; title: string | null }, string>("routineDay").bulkGet(page.map((s) => s.routineDayId ?? "")),
  ]);
  const exercises = new Map((await db.table<ExerciseRow, string>("exercise").bulkGet([...new Set(sets.map((s) => s.exerciseId))])).flatMap((e) => (e ? [[e.id, e] as const] : [])));
  return {
    total: sessions.length,
    rows: page.map((session, i) => {
      const own = sets.filter((s) => s.sessionId === session.id && s.side !== "RIGHT").sort((a, b) => (a.performedAt < b.performedAt ? -1 : 1));
      const totals = weeklyEffectiveSets(own, new Map([...exercises].map(([id, e]) => [id, e.muscles])));
      return {
        session, title: days[i]?.title || null, sets: own.length, exercises: [...new Set(own.map((s) => s.exerciseId))].flatMap((id) => exercises.get(id)?.name ?? []),
        muscles: [...totals].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([muscle]) => muscle),
      };
    }),
  };
}

export type SessionDetail = { session: SessionRow; groups: Array<{ exerciseId: string; name: string; measure: "REPS" | "SECONDS"; loadKind: LoadKind; /** El peso corporal que contaba ese día. */ bodyWeightKg: number | null; /** El último pesaje, para notar un lastre que no lo es. */ lastBodyWeightKg: number | null; sets: SetRow[] }> };
export type { SetRow };

export async function loadSession(db: MatiasDatabase, id: string): Promise<SessionDetail | null> {
  const session = await db.table<SessionRow, string>("workoutSession").get(id);
  if (!session) return null;
  const sets = (await workSets(db, [session])).sort((a, b) => (a.performedAt < b.performedAt ? -1 : 1));
  const ids = [...new Set(sets.map((s) => s.exerciseId))];
  const exercises = await db.table<ExerciseRow, string>("exercise").bulkGet(ids);
  const usesBody = exercises.map((e) => e?.measure === "REPS" && e.bodyweightFactor !== null);
  const weighIns = await db.table<BodyRow>("bodyWeightEntry").orderBy("naturalKey").toArray();
  const bodyWeightKg = usesBody.some(Boolean) ? bodyWeightLookup(weighIns)(session.localDate) : null;
  return {
    session,
    groups: ids.map((exerciseId, i) => ({
      exerciseId, name: exercises[i]?.name ?? "", measure: exercises[i]?.measure ?? "REPS", loadKind: exercises[i] ? loadKind(exercises[i]) : "NORMAL", lastBodyWeightKg: weighIns.at(-1)?.weightKg ?? null, bodyWeightKg: usesBody[i] ? bodyWeightKg : null,
      sets: sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.setNumber - b.setNumber),
    })),
  };
}

export type HeaviestBar = { exercise: string; weight: number; unit: WeightUnit; reps: number; date: string };

/** La serie con barra más pesada del periodo. Solo barra: ahí los kilos son kilos, no el número de una máquina. */
export async function loadHeaviestBar(db: MatiasDatabase, { today, range, part }: { today: string; range: Range; part: Group | null }): Promise<HeaviestBar | null> {
  const sessions = new Map((await sessionsFrom(db, since(range, today))).map((s) => [s.id, s]));
  const exercises = new Map((await db.table<ExerciseRow, string>("exercise").toArray()).filter((e) => e.equipmentType === "BARBELL" && (!part || groupOf(primaryOf(e)[0]!) === part)).map((e) => [e.id, e]));
  const kilos = (s: SetRow) => toKg(s.weight, s.unit);
  const best = (await workSets(db, [...sessions.values()])).filter((s) => exercises.has(s.exerciseId) && s.weight > 0 && (s.reps ?? 0) > 0)
    .reduce<SetRow | null>((top, s) => (!top || kilos(s) > kilos(top) || (kilos(s) === kilos(top) && s.reps! > top.reps!) ? s : top), null);
  return best && { exercise: exercises.get(best.exerciseId)!.name, weight: best.weight, unit: best.unit, reps: best.reps!, date: sessions.get(best.sessionId)!.localDate };
}
