// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sin Dexie ni Zod: la portada lo usa y no debe bajar la base de datos.
import { possibleWeights, type EquipmentProfile, type WeightUnit } from "@matias/engine";

/** Valores típicos: valen mientras la persona no configure su gimnasio (AGENTS.md §6). */
export const TYPICAL_BARBELL: Record<WeightUnit, Extract<EquipmentProfile, { equipment: "BARBELL" }>> = {
  KG: { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] },
  LB: { equipment: "BARBELL", unit: "LB", barWeight: 45, plates: [2.5, 5, 10, 25, 35, 45] },
};

/** Peso vecino para los botones − y +. Sin lista del equipo se mueve por el salto. */
export function adjacentWeight(exercise: { profile: EquipmentProfile | null; step: number }, weight: number, direction: 1 | -1): number {
  const reach = weight + 4 * exercise.step + 200;
  const known = exercise.profile ? possibleWeights(exercise.profile, reach) : [];
  if (known.length === 0) return Math.max(0, Math.round((weight + direction * exercise.step) * 100) / 100);
  return (direction === 1 ? known.find((w) => w > weight) : known.filter((w) => w < weight).at(-1)) ?? weight;
}
