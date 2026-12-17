// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { DEFAULT_INCREMENT } from "./thresholds";
import type { SessionResult, WeightLadder } from "./types";

/**
 * Todos los pesos distintos que la persona registró en el ejercicio.
 * @complexity O(n log n) en el número de series del historial
 */
export function buildWeightLadder(history: SessionResult[], increment: number | null): WeightLadder {
  const weights = new Set<number>();
  for (const session of history) {
    for (const set of session.sets) weights.add(set.weight);
  }
  return { steps: [...weights].sort((a, b) => a - b), increment };
}

/** @complexity O(n) en el número de escalones */
export function nextLadderStep(ladder: WeightLadder, current: number): number | null {
  const above = ladder.steps.find((step) => step > current);
  if (above !== undefined) return above;
  return ladder.increment === null ? null : current + ladder.increment;
}

/** @complexity O(n) en el número de escalones */
export function previousLadderStep(ladder: WeightLadder, current: number): number | null {
  for (let i = ladder.steps.length - 1; i >= 0; i--) {
    const step = ladder.steps[i]!;
    if (step < current) return step;
  }
  return null;
}

/** @complexity O(n) en el número de escalones */
export function roundDownToLadder(ladder: WeightLadder, value: number): number {
  for (let i = ladder.steps.length - 1; i >= 0; i--) {
    const step = ladder.steps[i]!;
    if (step <= value) return step;
  }
  const unit = ladder.increment ?? DEFAULT_INCREMENT;
  // Se redondea con tolerancia para que 7 / 2 no caiga por error de coma flotante.
  return Math.max(0, Math.floor(value / unit + 1e-9) * unit);
}

/** Peso de las series de descarga: un porcentaje menos que la serie tope, en la escalera. */
export function computeBackoffWeight(topWeight: number, backoffPercent: number, ladder: WeightLadder): number {
  return roundDownToLadder(ladder, topWeight * (1 - backoffPercent / 100));
}
