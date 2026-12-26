// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { resultsBySet, type SetResult } from "./session";
import { effectiveLoad } from "./strength";
import type { RoutineExerciseConfig, SetEntry } from "./types";
import { estimateOneRepMax } from "./warmup";

/** La serie que marcó el récord y la marca que superó: índice en `previous` y número de serie. */
export type PersonalRecord = { setNumber: number; previous: { session: number; setNumber: number } };

function markOf(config: RoutineExerciseConfig, set: SetResult, bodyWeightKg: number | null): number {
  if (config.measure === "SECONDS") return set.reps;
  // Sin saber cuánto se mueve en realidad, más ayuda parecería más fuerza.
  if (config.loadDirection === "ASSISTED" && config.bodyweightFactor === null) return 0;
  return estimateOneRepMax(effectiveLoad(config, set.weight, bodyWeightKg) ?? 0, set.reps);
}

function bestOf(config: RoutineExerciseConfig, sets: SetEntry[], bodyWeightKg: number | null): { setNumber: number; mark: number } | null {
  const sides = config.laterality === "UNILATERAL" ? 2 : 1;
  let best: { setNumber: number; mark: number } | null = null;
  for (const [setNumber, result] of [...resultsBySet({ localDate: "", sets })].sort(([a], [b]) => a - b)) {
    if (sides === 2 && sets.filter((s) => s.setNumber === setNumber).length < sides) continue;
    const mark = markOf(config, result, bodyWeightKg);
    if (mark > (best?.mark ?? 0)) best = { setNumber, mark };
  }
  return best;
}

/**
 * Récord personal de una sesión contra todas las anteriores, con los pesos en kg (REQ-RECORD). El peso
 * corporal es uno solo para lo viejo y lo nuevo: subir de peso no es un récord.
 * @complexity O(n) en el número de series del ejercicio (una sesión tiene como máximo 10 series)
 */
export function findRecord(
  config: RoutineExerciseConfig,
  current: SetEntry[],
  previous: SetEntry[][],
  bodyWeightKg: number | null,
): PersonalRecord | null {
  const today = bestOf(config, current, bodyWeightKg);
  if (today === null) return null;
  let beaten: { session: number; setNumber: number; mark: number } | null = null;
  for (const [session, sets] of previous.entries()) {
    const best = bestOf(config, sets, bodyWeightKg);
    if (best !== null && best.mark > (beaten?.mark ?? 0)) beaten = { session, ...best };
  }
  if (beaten === null || today.mark <= beaten.mark) return null;
  return { setNumber: today.setNumber, previous: { session: beaten.session, setNumber: beaten.setNumber } };
}
