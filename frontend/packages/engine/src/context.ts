// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { EquipmentType, RepRange, SetScheme } from "./types";

/**
 * Clave del contexto de progresión: ejercicio, esquema y rango, más el gimnasio en máquinas y
 * poleas (el mismo número en otra máquina es otra carga). Sugerencias, estancamientos y saltos
 * usan solo el historial de una clave; estadísticas y récords usan todo el del ejercicio.
 */
export function progressionContextKey(
  config: { exerciseId: string; setScheme: SetScheme; repRange: RepRange },
  equipmentType: EquipmentType,
  gymId: string | null,
): string {
  const base = `${config.exerciseId}|${config.setScheme}|${config.repRange.min}-${config.repRange.max}`;
  return equipmentType === "MACHINE" || equipmentType === "CABLE" ? `${base}|${gymId ?? "default"}` : base;
}
