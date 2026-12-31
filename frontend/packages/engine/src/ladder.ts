// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { possibleWeights } from "./profile";
import { DEFAULT_INCREMENT, GAP_MAX_JUMP } from "./thresholds";
import type { EquipmentProfile, SessionResult, WeightLadder } from "./types";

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

/** Para que 7 / 2 o 63 / 0,9 no caigan un escalón por error de coma flotante. */
const EPSILON = 1e-9;

/**
 * La escalera solo tiene pesos ya usados: un hueco entre ellos se rellena con el salto del ejercicio o, sin él,
 * con el menor salto visto, para no quedar muy por debajo de `value` (REQ-GYM-15).
 * @complexity O(n) en el número de escalones
 */
export function roundDownToLadder(ladder: WeightLadder, value: number): number {
  const { base, jump } = gapAt(ladder, value);
  return Math.max(0, base + Math.floor((value - base) / jump + EPSILON) * jump);
}

/** El escalón conocido bajo `value` y el salto con que se rellena el hueco desde ahí. */
function gapAt(ladder: WeightLadder, value: number): { base: number; jump: number } {
  const step = ladder.steps.filter((s) => s <= value + EPSILON).at(-1);
  const smallest = Math.min(GAP_MAX_JUMP, ...ladder.steps.slice(1).map((s, i) => s - ladder.steps[i]!));
  const jump = ladder.increment ?? (step === undefined ? DEFAULT_INCREMENT : Math.max(DEFAULT_INCREMENT, smallest));
  return { base: step ?? 0, jump };
}

/**
 * El mayor peso disponible que no pasa de `value`: con lista (discos, estante, lastres) sale de ella y nunca
 * baja del más liviano que hay; sin lista, de la escalera (REQ-GYM-15).
 * @complexity la de `possibleWeights`
 */
export function roundDownAvailable(ladder: WeightLadder, profile: EquipmentProfile | null, value: number): number {
  const best = profile && possibleWeights(profile, value + EPSILON).at(-1);
  if (best != null) return best;
  if (profile?.equipment === "BARBELL") return profile.barWeight;
  if (profile?.equipment === "DUMBBELL" && profile.rack.length > 0) return Math.min(...profile.rack);
  return roundDownToLadder(ladder, value);
}

/**
 * El peso disponible más cercano a `value` por debajo de `limit`; en un empate, el más liviano (REQ-WARM-11).
 * @complexity la de `possibleWeights`
 */
export function roundNearestAvailable(ladder: WeightLadder, profile: EquipmentProfile | null, value: number, limit: number): number {
  const down = roundDownAvailable(ladder, profile, value);
  const listed = profile ? possibleWeights(profile, limit) : [];
  const up = listed.length > 0
    ? listed.find((weight) => weight > down)
    : Math.min(down + gapAt(ladder, value).jump, ...ladder.steps.filter((step) => step > down));
  return up !== undefined && up < limit && up - value < value - down - EPSILON ? up : down;
}

/** Peso de las series de descarga: un porcentaje menos que la serie tope, en lo que hay. Nunca más que la tope. */
export function computeBackoffWeight(topWeight: number, backoffPercent: number, ladder: WeightLadder, profile: EquipmentProfile | null = null): number {
  return Math.min(topWeight, roundDownAvailable(ladder, profile, topWeight * (1 - backoffPercent / 100)));
}
