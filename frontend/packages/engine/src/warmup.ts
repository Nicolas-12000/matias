// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { roundDownAvailable } from "./ladder";
import { WARMUP_BY_COUNT, WARMUP_HEAVY_REPS, WARMUP_LIGHT_BAR_FACTOR, WARMUP_REP_CAPS, WARMUP_SECOND_COMPOUND } from "./thresholds";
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
 * Aproximaciones sobre el peso de trabajo, en lo que el equipo permite, sin duplicados y por debajo de él
 * (menos con la barra vacía, REQ-WARM-10). `body` es la parte del cuerpo que también se mueve: los porcentajes
 * son de la carga completa y el cuerpo solo es el piso; `null` si hace falta y no se conoce (REQ-WARM-12).
 * @complexity O(k · p · n) con k fijo (máximo 4 aproximaciones), p discos y n peso total
 */
export function computeWarmupSets(
  workWeight: number,
  scheme: WarmupScheme,
  ladder: WeightLadder,
  profile: EquipmentProfile | null = null,
  body: number | null = 0,
): WarmupSet[] {
  if (scheme.length === 0 || workWeight <= 0) return [];
  const [closest] = WARMUP_REP_CAPS;
  if (body === null) return [{ weight: 0, reps: closest.reps }];
  // Se trabaja con la barra vacía: no hay nada más liviano que cargar, solo un tanteo con ella (REQ-WARM-10).
  if (profile?.equipment === "BARBELL" && workWeight === profile.barWeight) return [{ weight: workWeight, reps: closest.reps }];
  const load = workWeight + body;
  const result: WarmupSet[] = [];
  for (const { percent, reps } of scheme) {
    const value = Math.max(0, (load * percent) / 100 - body);
    const weight = roundDownAvailable(ladder, profile, value);
    // Por debajo de la barra vacía no se puede; de la mancuerna más liviana, no vale la pena.
    const reachable = weight <= value + 1e-6 || profile?.equipment === "BARBELL";
    if (!reachable || weight + body <= 0 || weight >= workWeight || weight <= (result.at(-1)?.weight ?? -1)) continue;
    // La barra vacía o el cuerpo solo pueden quedar muy cerca del trabajo: ahí las repeticiones bajan para no fatigar.
    const cap = WARMUP_REP_CAPS.find((c) => weight + body > load * c.over);
    result.push({ weight, reps: cap ? Math.min(reps, cap.reps) : reps });
  }
  return result;
}
