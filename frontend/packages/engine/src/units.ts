// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { possibleWeights } from "./profile";
import type { EquipmentProfile, WeightUnit } from "./types";

/** Kilogramos por libra (valor exacto de la definición internacional). */
export const KG_PER_LB = 0.45359237;

// Salto por defecto cuando el perfil no da una lista de pesos (máquinas, poleas, sin perfil)
const FALLBACK_STEP = 2.5;

/** Peso en kg de una serie registrada en `unit`. Solo para estadísticas; nunca se reescribe el original. */
export function toKg(weight: number, unit: WeightUnit): number {
  return unit === "KG" ? weight : weight * KG_PER_LB;
}

/**
 * Convierte el último peso de trabajo a la unidad nueva y lo redondea hacia abajo al peso
 * disponible más cercano del perfil de esa unidad (nunca da más que el original).
 * @complexity O(p · peso) con p discos
 */
export function convertWorkingWeight(
  weight: number,
  from: WeightUnit,
  to: WeightUnit,
  profile: EquipmentProfile | null,
): number {
  if (from === to) return weight;
  const converted = to === "KG" ? weight * KG_PER_LB : weight / KG_PER_LB;
  const available = profile ? possibleWeights(profile, converted) : [];
  const best = available.at(-1);
  if (best !== undefined) return best;
  return Math.floor(converted / FALLBACK_STEP) * FALLBACK_STEP;
}
