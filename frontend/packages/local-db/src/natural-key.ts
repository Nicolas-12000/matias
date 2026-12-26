// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WritableEntity } from "./schemas";

// Llave natural (categoría A, AGENTS.md §7); debe coincidir con la restricción única del servidor.
export function naturalKeyOf(entity: WritableEntity, data: Record<string, unknown>): string | undefined {
  switch (entity) {
    case "setEntry":
      return [data.sessionId, data.exerciseId, data.isWarmup, data.setNumber, data.side ?? "-"].join("|");
    case "bodyWeightEntry":
      return String(data.localDate);
    case "exerciseSettings":
      return [data.exerciseId, data.gymId ?? "-"].join("|");
    case "equipmentProfile":
      return [data.gymId, data.equipmentType, data.unit].join("|");
    default:
      return undefined;
  }
}
