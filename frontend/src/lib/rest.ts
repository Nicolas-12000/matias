// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WorkoutExercise } from "@matias/local-db";

export type Rest = { /** La serie que lo empezó. */ setId: string; until: number; seconds: number };

/** El descanso que dejó la última serie guardada, o `null` si no toca (REQ-REST-4). */
export function currentRest(exercises: WorkoutExercise[]): Rest | null {
  if (exercises.every((e) => e.rows.every((r) => r.saved))) return null;
  const done = exercises.flatMap((exercise) => [...exercise.warmups, ...exercise.rows].flatMap((row) => (row.saved ? [{ exercise, row, saved: row.saved }] : [])));
  const last = done.reduce<(typeof done)[number] | null>((latest, d) => (latest && latest.saved.performedAt >= d.saved.performedAt ? latest : d), null);
  if (!last) return null;
  // Falta el otro lado de la misma serie: se sigue de una vez.
  if (last.exercise.rows.some((r) => !last.row.isWarmup && r.setNumber === last.row.setNumber && !r.saved)) return null;
  // Entre aproximaciones basta con lo que toma cambiar los discos (REQ-REST-2).
  if (last.row.isWarmup && last.exercise.warmups.some((w) => !w.saved)) return null;
  const seconds = last.exercise.rest[last.row.isWarmup ? "warmup" : "work"];
  return seconds === 0 ? null : { setId: last.saved.id, until: Date.parse(last.saved.performedAt) + seconds * 1000, seconds };
}
