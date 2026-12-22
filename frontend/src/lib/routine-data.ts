// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { deleteEntity, newId, writeEntity, type ExerciseRow, type MatiasDatabase, type PlannedRow, type WritableEntity } from "@matias/local-db";

export type RoutineDay = { id: string; routineId: string; dayOfWeek: number; kind: "WORKOUT" | "REST"; title: string | null };
export type PlannedExercise = { plan: PlannedRow; exercise: ExerciseRow };
export type RoutineView = { id: string; name: string; days: Array<RoutineDay & { items: PlannedExercise[] }> };

/** Lo que cada persona decide de un ejercicio en un día. */
export type Plan = Pick<PlannedRow, "sets" | "repMin" | "repMax" | "setScheme" | "backoffPercent" | "warmupEnabled" | "warmupSets" | "note">;
const DEFAULTS = { sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true, warmupSets: null, note: null } as const;
const SECONDS_RANGE = { repMin: 30, repMax: 60 };
export const defaultPlan = (measure: ExerciseRow["measure"]): Plan => ({ ...DEFAULTS, ...(measure === "SECONDS" && SECONDS_RANGE) });

const data = <T extends { id: string }>(row: T): Omit<T, "id"> => {
  const copy: Record<string, unknown> = { ...row };
  for (const key of ["id", "clientUpdatedAt", "naturalKey", "items"]) delete copy[key];
  return copy as Omit<T, "id">;
};
const put = (db: MatiasDatabase, entity: WritableEntity, entityId: string, values: Record<string, unknown>) =>
  writeEntity(db, { opId: newId(), entity, entityId, data: values, now: new Date().toISOString() });

export async function loadRoutine(db: MatiasDatabase): Promise<RoutineView | null> {
  const routine = await db.table<{ id: string; name: string; isActive: boolean }>("routine").filter((r) => r.isActive).first();
  if (!routine) return null;
  const days = await db.table<RoutineDay>("routineDay").where("routineId").equals(routine.id).toArray();
  const plans = await db.table<PlannedRow>("routineExercise").where("routineDayId").anyOf(days.map((d) => d.id)).toArray();
  const exercises = new Map((await db.table<ExerciseRow, string>("exercise").bulkGet([...new Set(plans.map((p) => p.exerciseId))])).flatMap((e) => (e ? [[e.id, e] as const] : [])));
  return {
    id: routine.id, name: routine.name,
    days: days.sort((a, b) => a.dayOfWeek - b.dayOfWeek).map((day) => ({
      ...day,
      items: plans.filter((p) => p.routineDayId === day.id).sort((a, b) => a.position - b.position).flatMap((plan) => {
        const exercise = exercises.get(plan.exerciseId);
        return exercise ? [{ plan, exercise }] : [];
      }),
    })),
  };
}

/** Semana completa de una vez: un doble toque o un cierre a mitad nunca deja media rutina. */
export function createRoutine(db: MatiasDatabase, name: string, workoutDays: ReadonlySet<number>): Promise<void> {
  return db.transaction("rw", db.table("routine"), db.table("routineDay"), db.outbox, async () => {
    // Sin cuenta el límite es una rutina (AGENTS.md §2, «Demo»).
    if ((await db.table("routine").count()) > 0) return;
    const routineId = newId();
    await put(db, "routine", routineId, { name, visibility: "PRIVATE", copiedFromId: null, isActive: true });
    for (let day = 1; day <= 7; day += 1) {
      await put(db, "routineDay", newId(), { routineId, dayOfWeek: day, kind: workoutDays.has(day) ? "WORKOUT" : "REST", title: null });
    }
  });
}

export async function renameRoutine(db: MatiasDatabase, id: string, name: string): Promise<void> {
  const row = await db.table<{ visibility: string; copiedFromId: string | null; isActive: boolean }>("routine").get(id);
  if (row) await put(db, "routine", id, { visibility: row.visibility, copiedFromId: row.copiedFromId, isActive: row.isActive, name });
}

/** Pasar un día a descanso conserva sus ejercicios: al volver a entreno siguen ahí. */
export const updateDay = (db: MatiasDatabase, day: RoutineDay, changes: Partial<Pick<RoutineDay, "kind" | "title">>) =>
  put(db, "routineDay", day.id, { ...data(day), ...changes });

export const updatePlan = (db: MatiasDatabase, plan: PlannedRow, changes: Partial<PlannedRow>) =>
  put(db, "routineExercise", plan.id, { ...data(plan), ...changes });

export function addExercise(db: MatiasDatabase, dayId: string, exercise: Pick<ExerciseRow, "id" | "measure">, plan?: Partial<Plan>): Promise<void> {
  return db.transaction("rw", db.table("routineExercise"), db.outbox, async () => {
    const existing = await db.table<PlannedRow>("routineExercise").where("routineDayId").equals(dayId).toArray();
    if (existing.some((p) => p.exerciseId === exercise.id)) return;
    await put(db, "routineExercise", newId(), {
      ...defaultPlan(exercise.measure), ...plan, routineDayId: dayId, exerciseId: exercise.id,
      position: Math.max(-1, ...existing.map((p) => p.position)) + 1,
    });
  });
}

export const removePlan = (db: MatiasDatabase, planId: string) =>
  deleteEntity(db, { opId: newId(), entity: "routineExercise", entityId: planId, now: new Date().toISOString() });

export async function movePlan(db: MatiasDatabase, items: PlannedExercise[], index: number, direction: 1 | -1): Promise<void> {
  const a = items[index]?.plan;
  const b = items[index + direction]?.plan;
  if (!a || !b) return;
  await db.transaction("rw", db.table("routineExercise"), db.outbox, async () => {
    await updatePlan(db, a, { position: b.position });
    await updatePlan(db, b, { position: a.position });
  });
}

/** Llena un día vacío con el plan de otro. Si ya tiene ejercicios no hace nada: un doble toque deja una sola copia. */
export function copyDay(db: MatiasDatabase, from: RoutineView["days"][number], to: RoutineDay): Promise<void> {
  return db.transaction("rw", db.table("routineExercise"), db.table("routineDay"), db.outbox, async () => {
    if ((await db.table("routineExercise").where("routineDayId").equals(to.id).count()) > 0) return;
    for (const { plan } of from.items) await put(db, "routineExercise", newId(), { ...data(plan), routineDayId: to.id });
    if (!to.title && from.title) await updateDay(db, to, { title: from.title });
  });
}

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
/** Busca sin tildes ni orden: «maquina remo» encuentra «Remo en máquina». */
export function matchesSearch(name: string, search: string): boolean {
  const target = plain(name);
  return plain(search).split(/\s+/).every((word) => target.includes(word));
}
