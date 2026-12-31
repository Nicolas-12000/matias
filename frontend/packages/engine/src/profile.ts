// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { MAX_BAR_WEIGHT, MAX_PLATE_WEIGHT, MIN_PLATE_WEIGHT } from "./thresholds";
import type { EquipmentProfile } from "./types";

type Barbell = Extract<EquipmentProfile, { equipment: "BARBELL" }>;
export type ProfileValidation = { ok: true } | { ok: false; code: string };

/** Los discos se manejan en centésimas enteras para no arrastrar errores de coma flotante. */
const CENTS = 100;
const toCents = (value: number): number => Math.round(value * CENTS);

/**
 * Repeticiones que se harían con `weight` según el 1RM (Epley al revés). La tolerancia es obligatoria:
 * sin ella 84 / 70 da 5,999… y `floor` devuelve 5 en vez de 6.
 * @complexity O(1)
 */
export function estimateRepsAtWeight(oneRepMax: number, weight: number): number {
  if (oneRepMax <= 0 || weight <= 0) return 0;
  return Math.max(0, Math.floor(30 * (oneRepMax / weight - 1) + 1e-9));
}

/** Salto mínimo en barra: un par del disco más pequeño. `null` sin discos. */
export function minimumJump(profile: Barbell): number | null {
  return profile.plates.length === 0 ? null : Math.round(2 * Math.min(...profile.plates) * CENTS) / CENTS;
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** Sumas por lado que se pueden armar con discos de cada valor (sin límite de cantidad), hasta `limit` centésimas. */
function reachableSides(plates: number[], limit: number): boolean[] {
  const reachable: boolean[] = new Array<boolean>(limit + 1).fill(false);
  reachable[0] = true;
  const coins = plates.map(toCents);
  // Solo los múltiplos del máximo común divisor de los discos se pueden armar.
  const step = coins.reduce((a, b) => gcd(a, b), 0) || 1;
  for (let sum = step; sum <= limit; sum += step) {
    reachable[sum] = coins.some((coin) => sum >= coin && reachable[sum - coin]!);
  }
  return reachable;
}

/**
 * Pesos que se pueden armar con el perfil, de menor a mayor, hasta `upTo`. En máquinas y poleas no hay
 * lista: se aprenden de lo registrado.
 * @complexity O(p · upTo) con p discos: programación dinámica, nunca todas las combinaciones
 */
export function possibleWeights(profile: EquipmentProfile, upTo: number): number[] {
  switch (profile.equipment) {
    case "DUMBBELL":
      return [...profile.rack].sort((a, b) => a - b).filter((w) => w <= upTo);
    case "BODYWEIGHT":
      return [0, ...[...profile.addedLoads].sort((a, b) => a - b)].filter((w) => w <= upTo);
    case "MACHINE":
    case "CABLE":
      return [];
    case "BARBELL": {
      if (upTo < profile.barWeight) return [];
      const barCents = toCents(profile.barWeight);
      const sideLimit = Math.floor((toCents(upTo) - barCents) / 2);
      const reachable = reachableSides(profile.plates, sideLimit);
      const weights: number[] = [];
      reachable.forEach((ok, side) => {
        if (ok) weights.push((barCents + 2 * side) / CENTS);
      });
      return weights;
    }
  }
}

/**
 * Discos por lado para un peso total, primero los más pesados, con la menor cantidad de discos.
 * `null` si el peso no se puede armar o es menor que la barra.
 * @complexity O(p · total) con p discos
 */
export function plateBreakdown(total: number, profile: Barbell): number[] | null {
  const doubleSide = toCents(total) - toCents(profile.barWeight);
  if (doubleSide < 0 || doubleSide % 2 !== 0) return null;
  const side = doubleSide / 2;
  const coins = [...new Set(profile.plates.map(toCents))].sort((a, b) => b - a);
  const fewest: number[] = new Array<number>(side + 1).fill(Infinity);
  fewest[0] = 0;
  for (let sum = 1; sum <= side; sum += 1) {
    for (const coin of coins) {
      if (sum >= coin) fewest[sum] = Math.min(fewest[sum]!, fewest[sum - coin]! + 1);
    }
  }
  if (!Number.isFinite(fewest[side])) return null;
  const result: number[] = [];
  let remaining = side;
  while (remaining > 0) {
    const coin = coins.find((c) => remaining >= c && fewest[remaining - c] === fewest[remaining]! - 1)!;
    result.push(coin / CENTS);
    remaining -= coin;
  }
  return result;
}

/** Valida un disco propio («+ Otro»): entre 0,25 y 100, dos decimales y sin repetir. */
export function validatePlate(value: number, existing: number[]): ProfileValidation {
  if (!(value >= MIN_PLATE_WEIGHT && value <= MAX_PLATE_WEIGHT)) return { ok: false, code: "PLATE_OUT_OF_RANGE" };
  if (Math.abs(value * CENTS - toCents(value)) > 1e-6) return { ok: false, code: "PLATE_TOO_PRECISE" };
  if (existing.some((plate) => toCents(plate) === toCents(value))) return { ok: false, code: "PLATE_DUPLICATE" };
  return { ok: true };
}

/** Valida el peso propio de la barra: entre 0 y 50 (0 sirve para máquinas guiadas sin barra). */
export function validateBarWeight(value: number): ProfileValidation {
  return value >= 0 && value <= MAX_BAR_WEIGHT ? { ok: true } : { ok: false, code: "BAR_OUT_OF_RANGE" };
}

/** Agrega un disco propio si es válido; si no, deja la lista igual. Siempre ordenada. */
export function withPlate(plates: number[], value: number): number[] {
  const sorted = [...plates].sort((a, b) => a - b);
  return validatePlate(value, plates).ok ? [...sorted, value].sort((a, b) => a - b) : sorted;
}
