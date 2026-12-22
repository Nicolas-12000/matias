// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import {
  bodyWeightTrend, computeStreak, computeWeeklyAdherence, effectiveLoad, estimateOneRepMax, relativeStrength, toKg, weeklyEffectiveSets,
  type BodyPhase, type BodyWeightTrend, type Muscle, type WeekAdherence, type WeightUnit,
} from "@matias/engine";
import type { ExerciseRow, MatiasDatabase, SessionRow } from "@matias/local-db";
import Dexie from "dexie";
import { shiftDate, weekStart } from "./workout-text";

export const RANGES = { "4w": 28, "12w": 84, "6m": 182, all: null } as const;
export type Range = keyof typeof RANGES;
export const HEATMAP_WEEKS = 16;
const BODY_FRESH_DAYS = 14;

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
const byDate = (a: { localDate: string }, b: { localDate: string }) => (a.localDate < b.localDate ? -1 : 1);
const since = (range: Range, today: string) => (RANGES[range] === null ? "" : shiftDate(today, -RANGES[range]!));
const sessionsFrom = (db: MatiasDatabase, from: string) =>
  db.table<SessionRow>("workoutSession").where("localDate").aboveOrEqual(from).filter((s) => COUNTS.has(s.status)).toArray();
const workSets = async (db: MatiasDatabase, sessions: Array<{ id: string }>) =>
  (await db.table<SetRow>("setEntry").where("sessionId").anyOf(sessions.map((s) => s.id)).toArray()).filter((s) => !s.isWarmup);

export type HeatDay = { date: string; kind: "done" | "rest" | "empty" | "future"; sets: number; title: string | null };
export type Consistency = { weeks: HeatDay[][]; streak: number; week: WeekAdherence; mostSets: number };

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
  const planned = days.filter((d) => d.kind === "WORKOUT").length;
  const resting = new Set(days.filter((d) => d.kind === "REST").map((d) => d.dayOfWeek));
  const weeks = Array.from({ length: HEATMAP_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d): HeatDay => {
      const date = shiftDate(start, w * 7 + d);
      const done = byDay.get(date);
      const kind = done ? "done" : date > today ? "future" : resting.has(d + 1) ? "rest" : "empty";
      return { date, kind, sets: done?.sets ?? 0, title: done?.title ?? null };
    }));

  const dates = sessions.map((s) => s.localDate).sort();
  const history: Array<{ weekStart: string; met: boolean; paused: boolean }> = [];
  for (let at = dates[0] ? weekStart(dates[0]) : monday; at < monday; at = shiftDate(at, 7)) {
    const end = shiftDate(at, 6);
    history.push({ weekStart: at, met: computeWeeklyAdherence(planned, dates, at).met, paused: pauses.some((p) => p.startsOn <= end && p.endsOn >= at) });
  }
  return { weeks, streak: computeStreak(history, monday), week: computeWeeklyAdherence(planned, dates, monday), mostSets: Math.max(1, ...weeks.flat().map((d) => d.sets)) };
}

export type ExerciseOption = { id: string; name: string };
export type Strength = {
  /** Los más usados primero. */
  options: ExerciseOption[];
  exercise: (ExerciseOption & { measure: "REPS" | "SECONDS" }) | null;
  /** Mejor 1RM estimado por día en kg, o los segundos más largos si va por tiempo. */
  points: Point[];
  relative: Point[];
  needsBodyWeight: boolean;
  bands: Band[];
};

const averageOn = (entries: BodyRow[], date: string, days: number): number | null => {
  const from = shiftDate(date, -(days - 1));
  const near = entries.filter((e) => e.localDate >= from && e.localDate <= date);
  return near.length === 0 ? null : near.reduce((sum, e) => sum + e.weightKg, 0) / near.length;
};

export async function loadStrength(db: MatiasDatabase, input: { today: string; range: Range; exerciseId: string | null }): Promise<Strength> {
  // Solo las llaves del índice: contar usos no carga años de series.
  const keys = (await db.table("setEntry").orderBy("[exerciseId+performedAt]").keys()) as unknown as Array<[string, string]>;
  const uses = new Map<string, number>();
  for (const [id] of keys) uses.set(id, (uses.get(id) ?? 0) + 1);
  const ids = [...uses.keys()].sort((a, b) => uses.get(b)! - uses.get(a)!);
  const rows = (await db.table<ExerciseRow, string>("exercise").bulkGet(ids)).filter((e): e is ExerciseRow => e !== undefined);
  const options = rows.map(({ id, name }) => ({ id, name }));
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
  const perGym = exercise.equipmentType === "MACHINE" || exercise.equipmentType === "CABLE";
  const from = since(input.range, input.today);
  const sessions = all.filter((s) => s.localDate >= from && (!perGym || s.gymId === all.at(-1)!.gymId));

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
    if (exercise.measure === "SECONDS") {
      keepBest(points, session.localDate, Math.max(...own.map((s) => s.durationSeconds ?? 0)));
      continue;
    }
    const bodyWeight = averageOn(body, session.localDate, BODY_FRESH_DAYS);
    const loads = own.map((s) => {
      const load = effectiveLoad({ ...exercise, exerciseId: exercise.id } as never, toKg(s.weight, s.unit), bodyWeight);
      return load === null ? null : estimateOneRepMax(load, s.reps ?? 0);
    }).filter((v): v is number => v !== null);
    if (loads.length === 0) { needsBodyWeight = true; continue; }
    const best = Math.max(...loads);
    keepBest(points, session.localDate, best);
    const week = averageOn(body, session.localDate, 7);
    if (week !== null) keepBest(relative, session.localDate, relativeStrength(best, week));
  }
  const bands: Band[] = [
    ...deloads.map((p) => ({ from: p.startsOn, to: p.endsOn, kind: "DELOAD" as const })),
    ...pauses.map((p) => ({ from: p.startsOn, to: p.endsOn, kind: "PAUSE" as const })),
  ];
  return { options, exercise: { id: exercise.id, name: exercise.name, measure: exercise.measure }, points, relative, needsBodyWeight, bands };
}

export type Body = { daily: Point[]; average: Point[]; goal: number | null; trend: BodyWeightTrend; latest: BodyRow | null; bands: Band[] };

export async function loadBody(db: MatiasDatabase, { today, range }: { today: string; range: Range }): Promise<Body> {
  const [entries, goal, phases] = await Promise.all([
    db.table<BodyRow>("bodyWeightEntry").toArray(),
    db.table<{ targetKg: number }>("weightGoal").toCollection().first(),
    db.table<PhaseRow>("bodyPhase").orderBy("startedOn").toArray(),
  ]);
  entries.sort(byDate);
  const from = since(range, today);
  const shown = entries.filter((e) => e.localDate >= from);
  return {
    daily: shown.map((e) => ({ date: e.localDate, value: e.weightKg })),
    average: shown.map((e) => ({ date: e.localDate, value: Math.round(averageOn(entries, e.localDate, 7)! * 10) / 10 })),
    goal: goal?.targetKg ?? null,
    trend: bodyWeightTrend(entries, goal?.targetKg ?? null, today),
    latest: entries.at(-1) ?? null,
    bands: phases.map((p) => ({ from: p.startedOn, to: p.endedOn ?? today, kind: p.phase })),
  };
}

/** Series efectivas de esta semana por músculo, de más a menos. */
export async function loadMuscles(db: MatiasDatabase, today: string): Promise<Array<{ muscle: Muscle; sets: number }>> {
  const sets = await workSets(db, await sessionsFrom(db, weekStart(today)));
  // Izquierda y derecha son una sola serie.
  const once = sets.filter((s) => s.side !== "RIGHT");
  const exercises = (await db.table<ExerciseRow, string>("exercise").bulkGet([...new Set(once.map((s) => s.exerciseId))])).filter((e) => e !== undefined);
  const totals = weeklyEffectiveSets(once, new Map(exercises.map((e) => [e.id, e.muscles])));
  return [...totals].map(([muscle, count]) => ({ muscle, sets: count })).sort((a, b) => b.sets - a.sets);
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

export type SessionDetail = { session: SessionRow; groups: Array<{ exerciseId: string; name: string; measure: "REPS" | "SECONDS"; sets: SetRow[] }> };
export type { SetRow };

export async function loadSession(db: MatiasDatabase, id: string): Promise<SessionDetail | null> {
  const session = await db.table<SessionRow, string>("workoutSession").get(id);
  if (!session) return null;
  const sets = (await workSets(db, [session])).sort((a, b) => (a.performedAt < b.performedAt ? -1 : 1));
  const ids = [...new Set(sets.map((s) => s.exerciseId))];
  const exercises = await db.table<ExerciseRow, string>("exercise").bulkGet(ids);
  return {
    session,
    groups: ids.map((exerciseId, i) => ({
      exerciseId, name: exercises[i]?.name ?? "", measure: exercises[i]?.measure ?? "REPS",
      sets: sets.filter((s) => s.exerciseId === exerciseId).sort((a, b) => a.setNumber - b.setNumber),
    })),
  };
}
