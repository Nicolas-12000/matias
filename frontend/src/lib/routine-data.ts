// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { deleteEntity, newId, writeEntity, type ExerciseRow, type MatiasDatabase, type PlannedRow, type WritableEntity } from "@matias/local-db";

export type RoutineDay = { id: string; routineId: string; dayOfWeek: number; kind: "WORKOUT" | "REST"; title: string | null };
export type PlannedExercise = { plan: PlannedRow; exercise: ExerciseRow };
export type RoutineView = { id: string; name: string; days: Array<RoutineDay & { items: PlannedExercise[] }> };

/** Lo que cada persona decide de un ejercicio en un día. */
export type Plan = Pick<PlannedRow, "sets" | "repMin" | "repMax" | "setScheme" | "backoffPercent" | "warmupEnabled" | "warmupSets" | "note" | "restSeconds">;
const DEFAULTS = { sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true, warmupSets: null, note: null } as const;
/** Solo lo que se decide del ejercicio: un `Plan` puede ser la fila entera, con su día y su llave. */
const planValues = ({ sets, repMin, repMax, setScheme, backoffPercent, warmupEnabled, warmupSets, note, restSeconds }: Plan): Plan =>
  ({ sets, repMin, repMax, setScheme, backoffPercent, warmupEnabled, warmupSets, note, ...(restSeconds !== undefined && { restSeconds }) });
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

export type RoutineRow = { id: string; name: string; visibility: "PRIVATE" | "PUBLIC"; copiedFromId: string | null; isActive: boolean; /** `YYYY-MM`; falta en filas de antes de que existiera. */ startedOn?: string | null };
const routines = (db: MatiasDatabase) => db.table<RoutineRow, string>("routine");
const hasOpenWorkout = async (db: MatiasDatabase) => (await db.table("workoutSession").filter((s) => s.status === "IN_PROGRESS").count()) > 0;
/** La activa primero; las demás por nombre. */
export const listRoutines = async (db: MatiasDatabase): Promise<RoutineRow[]> =>
  (await routines(db).toArray()).sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name, "es"));

// Todas con la misma hora: el servidor decide cuál quedó activa con ella (REQ-ROUTINE-2).
async function deactivateOthers(db: MatiasDatabase, id: string, now: string): Promise<void> {
  for (const row of await routines(db).filter((r) => r.isActive && r.id !== id).toArray()) {
    await writeEntity(db, { opId: newId(), entity: "routine", entityId: row.id, data: { ...data(row), isActive: false }, now });
  }
}

/** Una rutina de la app: siete días, y los de descanso no llevan título. */
export type Starter = { name: string; days: Array<{ title: string | null; exercises: Array<Pick<Plan, "sets" | "repMin" | "repMax"> & { exerciseId: string }> }> };
export const createFromStarter = (db: MatiasDatabase, starter: Starter, options?: { another?: boolean }): Promise<boolean> =>
  createRoutine(db, starter.name, new Set(starter.days.flatMap((d, i) => (d.title ? [i + 1] : []))), { ...options, week: starter.days });

/** Semana completa de una vez: un doble toque o un cierre a mitad nunca deja media rutina. */
export function createRoutine(db: MatiasDatabase, name: string, workoutDays: ReadonlySet<number>, { another = false, week }: { another?: boolean; week?: Starter["days"] } = {}): Promise<boolean> {
  return db.transaction("rw", [db.table("routine"), db.table("routineDay"), db.table("routineExercise"), db.table("workoutSession"), db.outbox], async () => {
    // Sin cuenta el límite es una rutina (AGENTS.md §2, «Demo»).
    if (!another && (await db.table("routine").count()) > 0) return false;
    // Cambiar de rutina con un entreno abierto lo dejaría sin día (REQ-ROUTINE-3).
    if (another && (await hasOpenWorkout(db))) return false;
    const routineId = newId();
    await deactivateOthers(db, routineId, new Date().toISOString());
    await put(db, "routine", routineId, { name, visibility: "PRIVATE", copiedFromId: null, isActive: true });
    for (let day = 1; day <= 7; day += 1) {
      const dayId = newId();
      const { title = null, exercises = [] } = week?.[day - 1] ?? {};
      await put(db, "routineDay", dayId, { routineId, dayOfWeek: day, kind: workoutDays.has(day) ? "WORKOUT" : "REST", title });
      for (const [position, plan] of exercises.entries()) await put(db, "routineExercise", newId(), { ...DEFAULTS, ...plan, routineDayId: dayId, position });
    }
    return true;
  });
}

export function activateRoutine(db: MatiasDatabase, id: string): Promise<boolean> {
  return db.transaction("rw", db.table("routine"), db.table("workoutSession"), db.outbox, async () => {
    const row = await routines(db).get(id);
    if (!row || (await hasOpenWorkout(db))) return false;
    const now = new Date().toISOString();
    await deactivateOthers(db, id, now);
    await writeEntity(db, { opId: newId(), entity: "routine", entityId: id, data: { ...data(row), isActive: true }, now });
    return true;
  });
}

export async function updateRoutine(db: MatiasDatabase, id: string, changes: Partial<Pick<RoutineRow, "name" | "visibility" | "startedOn">>): Promise<void> {
  const row = await routines(db).get(id);
  if (row) await put(db, "routine", id, { ...data(row), ...changes });
}

/** Una copia propia, privada y sin usar: se activa cuando se quiera. */
export function duplicateRoutine(db: MatiasDatabase, id: string, name: string): Promise<boolean> {
  return db.transaction("rw", db.table("routine"), db.table("routineDay"), db.table("routineExercise"), db.outbox, async () => {
    if (!(await routines(db).get(id))) return false;
    const routineId = newId();
    await put(db, "routine", routineId, { name, visibility: "PRIVATE", copiedFromId: null, isActive: false });
    for (const day of await db.table<RoutineDay>("routineDay").where("routineId").equals(id).sortBy("dayOfWeek")) {
      const dayId = newId();
      await put(db, "routineDay", dayId, { ...data(day), routineId });
      for (const plan of await db.table<PlannedRow>("routineExercise").where("routineDayId").equals(day.id).sortBy("position")) {
        await put(db, "routineExercise", newId(), { ...data(plan), routineDayId: dayId });
      }
    }
    return true;
  });
}

/**
 * Solo una que no esté en uso. Se borra la rutina y no sus días: los entrenos ya hechos
 * siguen sabiendo de qué día eran (REQ-ROUTINE-4).
 */
export async function removeRoutine(db: MatiasDatabase, id: string): Promise<void> {
  if ((await routines(db).get(id))?.isActive !== false) return;
  await deleteEntity(db, { opId: newId(), entity: "routine", entityId: id, now: new Date().toISOString() });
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

/** Los días y valores con que quedó un ejercicio al editarlo. Si al guardar pasó a ser una versión propia, `id` es la nueva. */
export function savePlans(db: MatiasDatabase, days: RoutineView["days"], exercise: Pick<ExerciseRow, "id" | "measure">, chosen: string[], edited: Record<string, Plan>): Promise<void> {
  return db.transaction("rw", db.table("routineExercise"), db.outbox, async () => {
    // Se leen ahora: guardar el ejercicio pudo cambiar a cuál apuntan.
    const rows = await db.table<PlannedRow>("routineExercise").where("exerciseId").equals(exercise.id).toArray();
    for (const day of days) {
      const row = rows.find((r) => r.routineDayId === day.id);
      const plan = edited[day.id];
      if (!chosen.includes(day.id)) { if (row) await removePlan(db, row.id); }
      else if (!row) await addExercise(db, day.id, exercise, plan && planValues(plan));
      else if (plan) await updatePlan(db, row, planValues(plan));
    }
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
