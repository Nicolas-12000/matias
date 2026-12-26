// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { estimateRepsAtWeight } from "./profile";
import { estimateOneRepMax } from "./warmup";
import type { RoutineExerciseConfig, SetEntry } from "./types";

/**
 * Peso de la serie siguiente en la calibración de una sesión nueva: dentro del rango se mantiene;
 * fuera, el mayor peso disponible cuyas reps estimadas llegan a la mitad del rango. Nunca baja del
 * menor peso disponible.
 * @param available pesos que se pueden armar, de menor a mayor
 * @complexity O(n) en los pesos disponibles
 */
export function calibrateNextSet(config: RoutineExerciseConfig, setsSoFar: SetEntry[], available: number[]): number {
  const last = setsSoFar[setsSoFar.length - 1];
  if (last === undefined || available.length === 0) return last?.weight ?? 0;
  const { min, max } = config.repRange;
  if (last.reps >= min && last.reps <= max) return last.weight;
  const goal = Math.floor((min + max) / 2);
  const oneRepMax = estimateOneRepMax(last.weight, last.reps);
  const fitting = available.filter((w) => estimateRepsAtWeight(oneRepMax, w) >= goal);
  return fitting.at(-1) ?? available[0]!;
}
