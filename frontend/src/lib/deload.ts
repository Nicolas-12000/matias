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

/** La descarga que cubre hoy, si hay. */
export const runningDeload = (db: MatiasDatabase, today: string) =>
  db.table<{ startsOn: string; endsOn: string }>("deloadPeriod").filter((d) => d.startsOn <= today && today <= d.endsOn).first();

export type DeloadDay = { id: string; dayOfWeek: number; title: string | null; exercises: WorkoutExercise[] };

/** La rutina en uso tal como quedaría en descarga, para verla antes de programarla. La rutina no se toca. */
export async function loadDeloadPlan(db: MatiasDatabase, today: string): Promise<DeloadDay[]> {
  const routine = await db.table<{ id: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return [];
  const [days, chosen, band] = await Promise.all([
    db.table<Omit<DeloadDay, "exercises"> & { kind: string }>("routineDay").where("routineId").equals(routine.id).filter((d) => d.kind === "WORKOUT").sortBy("dayOfWeek"),
    db.meta.get("currentGym"), ageBand(db, today),
  ]);
  const gym = chosen ? await db.table<{ id: string; isDefault: boolean }>("gym").get(chosen.value as string) : undefined;
  const gymId = gym && !gym.isDefault ? gym.id : null;
  const plans = await Promise.all(days.map((d) => loadWorkout(db, { today, routineDayId: d.id, gymId, ageBand: band, asDeload: true })));
  return days.map((d, i) => ({ id: d.id, dayOfWeek: d.dayOfWeek, title: d.title, exercises: plans[i]! })).filter((d) => d.exercises.length > 0);
}
