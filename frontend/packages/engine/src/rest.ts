// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { REST_SECONDS, WARMUP_HEAVY_REPS } from "./thresholds";
import type { RoutineExerciseConfig } from "./types";

/**
 * Segundos de descanso después de una serie (REQ-REST-2). Lo que la persona elige manda; 0 es sin descanso.
 * @complexity O(1)
 */
export function restAfterSet(config: Pick<RoutineExerciseConfig, "measure" | "repRange">, { chosen, compound, isWarmup }: { chosen: number | null; compound: boolean; isWarmup: boolean }): number {
  const reps = config.measure === "REPS";
  const automatic = reps && config.repRange.max <= WARMUP_HEAVY_REPS ? REST_SECONDS.heavy : reps && compound ? REST_SECONDS.compound : REST_SECONDS.other;
  const rest = chosen ?? automatic;
  return isWarmup ? Math.min(rest, REST_SECONDS.warmup) : rest;
}
