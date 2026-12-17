// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { roundDownToLadder } from "./ladder";
import { WARMUP_FULL, WARMUP_SHORT } from "./thresholds";
import type { RoutineExerciseConfig, WarmupScheme, WarmupSet, WeightLadder } from "./types";

/** 1RM estimado (Epley), redondeado a 0,1. Sin repeticiones vale 0. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  const raw = reps === 1 ? weight : weight * (1 + reps / 30);
  return Math.round(raw * 10) / 10;
}

export function chooseWarmupScheme(
  config: RoutineExerciseConfig,
  isFirstExerciseForPrimaryMuscleToday: boolean,
): WarmupScheme {
  if (!config.warmupEnabled || config.loadDirection === "ASSISTED" || config.measure === "SECONDS") {
    return "NONE";
  }
  return config.equipmentType === "BARBELL" && isFirstExerciseForPrimaryMuscleToday ? "FULL" : "SHORT";
}

/**
 * Aproximaciones sobre el peso de trabajo, en la escalera, sin duplicados y siempre por debajo.
 * @complexity O(k n) con k fijo (máximo 4 aproximaciones) y n escalones
 */
export function computeWarmupSets(workWeight: number, scheme: WarmupScheme, ladder: WeightLadder): WarmupSet[] {
  if (scheme === "NONE") return [];
  const plan = scheme === "FULL" ? WARMUP_FULL : WARMUP_SHORT;
  const result: WarmupSet[] = [];
  for (const { percent, reps } of plan) {
    const weight = roundDownToLadder(ladder, (workWeight * percent) / 100);
    const last = result[result.length - 1];
    if (weight < workWeight && (last === undefined || weight > last.weight)) {
      result.push({ weight, reps });
    }
  }
  return result;
}
