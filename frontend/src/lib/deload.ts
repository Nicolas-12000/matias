// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { loadWorkout, openSession, suggestsDeload, type MatiasDatabase, type WorkoutExercise } from "@matias/local-db";
import { ageBand } from "./age";
import { shiftDate } from "./workout-text";

const KEY = "deloadSkipped";
const SKIP_DAYS = 7;
/** Tras una descarga hace falta volver a entrenar normal antes de juzgar otra vez: lo mismo que dura la ventana de estancamiento. */
const REST_DAYS = 21;

export const skipDeload = (db: MatiasDatabase, today: string) => db.meta.put({ key: KEY, value: shiftDate(today, SKIP_DAYS) });

/** Si conviene ofrecer una semana de descarga hoy (REQ-ENG-6). Nunca con un entreno abierto ni con otra ya programada o reciente. */
export async function deloadDue(db: MatiasDatabase, today: string, gymId: string | null): Promise<boolean> {
  const [session, skipped, recent, band] = await Promise.all([
    openSession(db), db.meta.get(KEY), db.table<{ endsOn: string }>("deloadPeriod").filter((d) => d.endsOn > shiftDate(today, -REST_DAYS)).count(), ageBand(db, today),
  ]);
  if (session || recent > 0 || (skipped && (skipped.value as string) > today)) return false;
  return suggestsDeload(db, { today, gymId, ageBand: band });
}

/** El gimnasio elegido; el predeterminado es null. */
async function currentGymId(db: MatiasDatabase): Promise<string | null> {
  const chosen = await db.meta.get("currentGym");
  const gym = chosen ? await db.table<{ id: string; isDefault: boolean }>("gym").get(chosen.value as string) : undefined;
  return gym && !gym.isDefault ? gym.id : null;
}

/** Un ejercicio de la rutina como saldría hoy: sirve para ver sus aproximaciones mientras se editan. */
export async function previewExercise(db: MatiasDatabase, today: string, plan: { id: string; routineDayId: string }): Promise<WorkoutExercise | null> {
  const [gymId, band] = await Promise.all([currentGymId(db), ageBand(db, today)]);
  return (await loadWorkout(db, { today, routineDayId: plan.routineDayId, gymId, ageBand: band })).find((e) => e.plan.id === plan.id) ?? null;
}

/** La descarga que cubre hoy, si hay. */
export const runningDeload = (db: MatiasDatabase, today: string) =>
  db.table<{ startsOn: string; endsOn: string }>("deloadPeriod").filter((d) => d.startsOn <= today && today <= d.endsOn).first();

/** Lo que cambia esta semana en la rutina, por ejercicio. Se calcula, no se escribe: al terminar vuelve tal cual (REQ-ENG-10). */
export async function loadRunningDeload(db: MatiasDatabase, today: string): Promise<{ until: string; plans: ReadonlyMap<string, WorkoutExercise> } | null> {
  const running = await runningDeload(db, today);
  if (!running) return null;
  const exercises = (await loadDeloadPlan(db, today)).flatMap((d) => d.exercises);
  return { until: running.endsOn, plans: new Map(exercises.filter((e) => e.target.reason === "DELOAD").map((e) => [e.plan.id, e])) };
}

export type DeloadDay = { id: string; dayOfWeek: number; title: string | null; exercises: WorkoutExercise[] };

/** La rutina en uso tal como quedaría en descarga, para verla antes de programarla. La rutina no se toca. */
export async function loadDeloadPlan(db: MatiasDatabase, today: string): Promise<DeloadDay[]> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return [];
  const [days, gymId, band] = await Promise.all([
    db.table<Omit<DeloadDay, "exercises"> & { kind: string }>("routineDay").where("routineId").equals(routine.id).filter((d) => d.kind === "WORKOUT").sortBy("dayOfWeek"),
    currentGymId(db), ageBand(db, today),
  ]);
  const plans = await Promise.all(days.map((d) => loadWorkout(db, { today, routineDayId: d.id, gymId, ageBand: band, asDeload: true })));
  return days.map((d, i) => ({ id: d.id, dayOfWeek: d.dayOfWeek, title: d.title, exercises: plans[i]! })).filter((d) => d.exercises.length > 0);
}
