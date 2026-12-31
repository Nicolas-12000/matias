// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { roundDownToLadder } from "./ladder";
import { possibleWeights } from "./profile";
import { DEFAULT_INCREMENT, WARMUP_BY_COUNT, WARMUP_HEAVY_REPS, WARMUP_LIGHT_BAR_FACTOR, WARMUP_MAX_JUMP, WARMUP_REP_CAPS, WARMUP_SECOND_COMPOUND } from "./thresholds";
import type { EquipmentProfile, RoutineExerciseConfig, WarmupScheme, WarmupSet, WeightLadder } from "./types";

/** 1RM estimado (Epley), redondeado a 0,1. Sin repeticiones vale 0. */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (reps <= 0) return 0;
  const raw = reps === 1 ? weight : weight * (1 + reps / 30);
  return Math.round(raw * 10) / 10;
}

export type WarmupContext = {
  /** Mueve más de un músculo (el ejercicio tiene músculos de apoyo). */
  compound: boolean;
  isFirstForPrimaryMuscleToday: boolean;
  workWeight: number;
  profile: EquipmentProfile | null;
  /** En descarga se hace la mitad (REQ-WARM-8). */
  isDeload?: boolean;
};

/** Qué pasos hacer antes de las series de trabajo (REQ-WARM). Lo que la persona elige manda. */
export function chooseWarmupScheme(config: RoutineExerciseConfig, context: WarmupContext): WarmupScheme {
  const scheme = plannedScheme(config, context);
  // El peso no baja en descarga, así que calentar sigue haciendo falta; lo que baja es el volumen, como en las series.
  const count = context.isDeload ? Math.ceil(scheme.length / 2) : scheme.length;
  if (count === scheme.length) return scheme;
  return count === 1 ? oneStep(context.compound) : WARMUP_BY_COUNT[count]!;
}

const oneStep = (compound: boolean): WarmupScheme => (compound ? WARMUP_SECOND_COMPOUND : WARMUP_BY_COUNT[1]);

function plannedScheme(config: RoutineExerciseConfig, context: WarmupContext): WarmupScheme {
  if (!config.warmupEnabled || config.loadDirection === "ASSISTED" || config.measure === "SECONDS") return [];
  const { compound, isFirstForPrimaryMuscleToday, workWeight, profile } = context;
  const count = config.warmupSets ?? null;
  if (count !== null) return count === 1 ? oneStep(compound) : (WARMUP_BY_COUNT[count] ?? []);
  if (!isFirstForPrimaryMuscleToday) return compound ? WARMUP_SECOND_COMPOUND : [];
  if (!compound) return WARMUP_BY_COUNT[1];
  if (profile?.equipment === "BARBELL" && workWeight <= profile.barWeight * WARMUP_LIGHT_BAR_FACTOR) return WARMUP_BY_COUNT[2];
  return WARMUP_BY_COUNT[config.repRange.max <= WARMUP_HEAVY_REPS ? 4 : 3];
}

/**
 * La escalera solo tiene pesos ya trabajados: si hay un hueco, se sube por él para no quedar muy por debajo (REQ-WARM-11).
 * @complexity O(n) en el número de escalones
 */
function roundDownFillingGaps(ladder: WeightLadder, value: number): number {
  const step = roundDownToLadder(ladder, value);
  const smallest = Math.min(WARMUP_MAX_JUMP, ...ladder.steps.slice(1).map((s, i) => s - ladder.steps[i]!));
  const jump = ladder.increment ?? Math.max(DEFAULT_INCREMENT, smallest);
  return step + Math.floor((value - step) / jump + 1e-9) * jump;
}

/**
 * Redondeo de una aproximación a lo que se puede armar: con perfil, el mayor peso posible que no
 * pase el valor (con barra, nunca menos que la barra vacía); sin perfil, la escalera.
 */
function roundWarmup(value: number, ladder: WeightLadder, profile: EquipmentProfile | null): number | null {
  if (profile === null || profile.equipment === "MACHINE" || profile.equipment === "CABLE") {
    return roundDownFillingGaps(ladder, value);
  }
  const best = possibleWeights(profile, value).at(-1);
  if (best !== undefined) return best;
  return profile.equipment === "BARBELL" ? profile.barWeight : null;
}

/**
 * Aproximaciones sobre el peso de trabajo, en lo que el equipo permite, sin duplicados, nunca en cero y por debajo
 * (menos con la barra vacía, REQ-WARM-10).
 * @complexity O(k · p · n) con k fijo (máximo 4 aproximaciones), p discos y n peso total
 */
export function computeWarmupSets(
  workWeight: number,
  scheme: WarmupScheme,
  ladder: WeightLadder,
  profile: EquipmentProfile | null = null,
): WarmupSet[] {
  const result: WarmupSet[] = [];
  for (const { percent, reps } of scheme) {
    const weight = roundWarmup((workWeight * percent) / 100, ladder, profile);
    const last = result[result.length - 1];
    if (weight !== null && weight > 0 && weight < workWeight && (last === undefined || weight > last.weight)) {
      // La barra vacía puede quedar muy cerca del trabajo: ahí las repeticiones bajan para no fatigar.
      const cap = WARMUP_REP_CAPS.find((c) => weight > workWeight * c.over);
      result.push({ weight, reps: cap ? Math.min(reps, cap.reps) : reps });
    }
  }
  // Se trabaja con la barra vacía: no hay nada más liviano que cargar, solo un tanteo con ella (REQ-WARM-10).
  if (scheme.length > 0 && profile?.equipment === "BARBELL" && workWeight > 0 && workWeight === profile.barWeight) return [{ weight: workWeight, reps: WARMUP_REP_CAPS[0].reps }];
  return result;
}
