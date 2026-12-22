// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { roundDownToLadder } from "./ladder";
import { possibleWeights } from "./profile";
import { WARMUP_FULL, WARMUP_SHORT } from "./thresholds";
import type { EquipmentProfile, RoutineExerciseConfig, WarmupScheme, WarmupSet, WeightLadder } from "./types";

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
 * Redondeo de una aproximación a lo que se puede armar: con perfil, el mayor peso posible que no
 * pase el valor (con barra, nunca menos que la barra vacía); sin perfil, la escalera.
 */
function roundWarmup(value: number, ladder: WeightLadder, profile: EquipmentProfile | null): number | null {
  if (profile === null || profile.equipment === "MACHINE" || profile.equipment === "CABLE") {
    return roundDownToLadder(ladder, value);
  }
  const best = possibleWeights(profile, value).at(-1);
  if (best !== undefined) return best;
  return profile.equipment === "BARBELL" ? profile.barWeight : null;
}

/**
 * Aproximaciones sobre el peso de trabajo, en lo que el equipo permite, sin duplicados, nunca en cero y siempre por debajo.
 * @complexity O(k · p · n) con k fijo (máximo 4 aproximaciones), p discos y n peso total
 */
export function computeWarmupSets(
  workWeight: number,
  scheme: WarmupScheme,
  ladder: WeightLadder,
  profile: EquipmentProfile | null = null,
): WarmupSet[] {
  if (scheme === "NONE") return [];
  const plan = scheme === "FULL" ? WARMUP_FULL : WARMUP_SHORT;
  const result: WarmupSet[] = [];
  for (const { percent, reps } of plan) {
    const weight = roundWarmup((workWeight * percent) / 100, ladder, profile);
    const last = result[result.length - 1];
    if (weight !== null && weight > 0 && weight < workWeight && (last === undefined || weight > last.weight)) {
      result.push({ weight, reps });
    }
  }
  return result;
}
