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
/** Busca por nombre, músculo o parte del cuerpo: «pierna» trae sentadillas y zancadas. */
export const findExercises = (exercises: ExerciseRow[], search: string): ExerciseRow[] =>
  exercises.filter((e) => matchesSearch(`${e.name} ${primaryOf(e).map((m) => `${es.routines.muscles[m]} ${es.exercises.groups[groupOf(m)]}`).join(" ")}`, search)).sort((a, b) => a.name.localeCompare(b.name, "es"));
const isUsed = async (db: MatiasDatabase, id: string) => (await db.table("setEntry").where("[exerciseId+performedAt]").between([id, ""], [id, "\uffff"]).count()) > 0;

/** Crea o edita un ejercicio propio. Con series guardadas solo cambian el nombre y los músculos (REQ-EXERCISE-3). */
export async function saveExercise(db: MatiasDatabase, id: string, { muscle, helpers, ...input }: ExerciseInput): Promise<void> {
  const existing = await db.table<ExerciseRow, string>("exercise").get(id);
  if (existing && existing.scope !== "PERSONAL") return;
  const fixed = existing && (await isUsed(db, id)) ? { equipmentType: existing.equipmentType, measure: existing.measure, laterality: existing.laterality } : null;
  await writeEntity(db, {
    opId: newId(), entity: "personalExercise", entityId: id, now: new Date().toISOString(),
    data: {
      loadDirection: "ADDED", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, ...(existing && { loadDirection: existing.loadDirection, bodyweightFactor: existing.bodyweightFactor, defaultIncrement: existing.defaultIncrement }),
      scope: "PERSONAL", ...input, ...fixed,
      muscles: [{ muscle, role: "PRIMARY" }, ...helpers.filter((m) => m !== muscle).map((m) => ({ muscle: m, role: "SECONDARY" }))],
    },
  });
}

/** Lo que se sabe de un ejercicio en esta cuenta: de eso depende qué se puede cambiar. */
export async function exerciseUse(db: MatiasDatabase, id: string): Promise<{ logged: boolean; dayIds: string[] }> {
  const plans = await db.table<{ exerciseId: string; routineDayId: string }>("routineExercise").filter((p) => p.exerciseId === id).toArray();
  return { logged: await isUsed(db, id), dayIds: plans.map((p) => p.routineDayId) };
}

export async function deleteExercise(db: MatiasDatabase, id: string): Promise<void> {
  const { logged, dayIds } = await exerciseUse(db, id);
  if (logged || dayIds.length > 0) return;
  await deleteEntity(db, { opId: newId(), entity: "personalExercise", entityId: id, now: new Date().toISOString() });
}
