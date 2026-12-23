// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { deleteEntity, newId, writeEntity, type ExerciseRow, type MatiasDatabase } from "@matias/local-db";
import { matchesSearch } from "./routine-data";

export type Muscle = ExerciseRow["muscles"][number]["muscle"];
/** Parte del cuerpo → sus músculos. Sale del músculo principal: no se guarda, así nunca se contradicen. */
export const GROUPS = {
  CHEST: ["CHEST"], BACK: ["BACK"], SHOULDERS: ["SHOULDERS"], ARMS: ["BICEPS", "TRICEPS", "FOREARMS"], LEGS: ["QUADS", "HAMSTRINGS", "GLUTES", "CALVES"], CORE: ["ABS"],
} as const satisfies Record<string, readonly Muscle[]>;
export type Group = keyof typeof GROUPS;
export const GROUP_NAMES = Object.keys(GROUPS) as Group[];
export const groupOf = (muscle: Muscle): Group => GROUP_NAMES.find((g) => (GROUPS[g] as readonly Muscle[]).includes(muscle))!;

export type ExerciseInput = Pick<ExerciseRow, "name" | "equipmentType" | "measure" | "laterality"> & { muscle: Muscle; helpers: Muscle[] };

export const primaryOf = (exercise: ExerciseRow): Muscle[] => exercise.muscles.filter((m) => m.role === "PRIMARY").map((m) => m.muscle);
const sameAs = (e: ExerciseRow) => `${e.name.trim().toLowerCase()}|${e.equipmentType}`;
/** Busca por nombre, músculo o parte del cuerpo: «pierna» trae sentadillas y zancadas. Tu versión reemplaza a la del catálogo. */
export const findExercises = (exercises: ExerciseRow[], search: string): ExerciseRow[] => {
  const own = new Set(exercises.filter((e) => e.scope === "PERSONAL").map(sameAs));
  return exercises.filter((e) => e.scope === "PERSONAL" || !own.has(sameAs(e))).filter((e) => matchesSearch(`${e.name} ${primaryOf(e).map((m) => `${es.routines.muscles[m]} ${es.exercises.groups[groupOf(m)]}`).join(" ")}`, search)).sort((a, b) => a.name.localeCompare(b.name, "es"));
};
const isUsed = async (db: MatiasDatabase, id: string) => (await db.table("setEntry").where("[exerciseId+performedAt]").between([id, ""], [id, "\uffff"]).count()) > 0;

export const musclesOf = ({ muscle, helpers }: Pick<ExerciseInput, "muscle" | "helpers">): ExerciseRow["muscles"] =>
  [{ muscle, role: "PRIMARY" }, ...helpers.filter((m) => m !== muscle).map((m) => ({ muscle: m, role: "SECONDARY" as const }))];

/**
 * Crea o edita un ejercicio propio. Con series guardadas solo cambian el nombre y los músculos (REQ-EXERCISE-3).
 * `from`: el del catálogo que se está editando. Nace la versión propia y ocupa su lugar en la rutina y el historial.
 */
export function saveExercise(db: MatiasDatabase, id: string, input: ExerciseInput, from?: string): Promise<void> {
  return db.transaction("rw", [...MOVED.map((name) => db.table(name)), db.table("exercise"), db.outbox], async () => {
    await writeExercise(db, id, input, from);
    if (from) for (const entity of MOVED) {
      // La misma fila con otro ejercicio: si algo falla al sincronizar, la serie sigue estando donde estaba.
      for (const row of await db.table<{ id: string; exerciseId: string }>(entity).filter((r) => r.exerciseId === from).toArray()) {
        await writeEntity(db, { opId: newId(), entity, entityId: row.id, data: { ...row, exerciseId: id }, now: new Date().toISOString() });
      }
    }
  });
}
const MOVED = ["routineExercise", "exerciseSettings", "setEntry"] as const;

async function writeExercise(db: MatiasDatabase, id: string, { muscle, helpers, ...input }: ExerciseInput, from?: string): Promise<void> {
  const table = db.table<ExerciseRow, string>("exercise");
  const current = await table.get(id);
  if (current && current.scope !== "PERSONAL") return;
  const existing = current ?? (from ? await table.get(from) : undefined);
  const fixed = existing && (await isUsed(db, existing.id)) ? { equipmentType: existing.equipmentType, measure: existing.measure, laterality: existing.laterality } : null;
  await writeEntity(db, {
    opId: newId(), entity: "personalExercise", entityId: id, now: new Date().toISOString(),
    data: {
      loadDirection: "ADDED", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, ...(existing && { loadDirection: existing.loadDirection, bodyweightFactor: existing.bodyweightFactor, defaultIncrement: existing.defaultIncrement }),
      scope: "PERSONAL", ...input, ...fixed,
      muscles: musclesOf({ muscle, helpers }),
    },
  });
}

/** Lo que se sabe de un ejercicio en esta cuenta: de eso depende qué se puede cambiar. */
export async function exerciseUse(db: MatiasDatabase, id: string): Promise<{ logged: boolean; dayIds: string[] }> {
  const plans = await db.table<{ exerciseId: string; routineDayId: string }>("routineExercise").filter((p) => p.exerciseId === id).toArray();
  // Los días de una rutina borrada quedan para el historial, pero ya no retienen el ejercicio.
  const days = await db.table<{ id: string; routineId: string }>("routineDay").bulkGet(plans.map((p) => p.routineDayId));
  const alive = await db.table("routine").bulkGet(days.map((d) => d?.routineId ?? ""));
  return { logged: await isUsed(db, id), dayIds: plans.flatMap((p, i) => (alive[i] ? [p.routineDayId] : [])) };
}

export async function deleteExercise(db: MatiasDatabase, id: string): Promise<void> {
  const { logged, dayIds } = await exerciseUse(db, id);
  if (logged || dayIds.length > 0) return;
  await deleteEntity(db, { opId: newId(), entity: "personalExercise", entityId: id, now: new Date().toISOString() });
}
