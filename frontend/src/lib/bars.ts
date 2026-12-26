// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Aparte de gym-data.ts: la portada muestra barras y no debe bajar la base de datos.
import type { WeightUnit } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";

export const BAR_OPTIONS: Record<WeightUnit, number[]> = { KG: [20, 15, 10, 0], LB: [45, 35, 0] };
/** Cómo se nombra una barra: la Z se reconoce por su nombre, no por sus kilos. */
export function barName(bar: number, unit: WeightUnit): string {
  if (bar === 0) return es.gym.noBar;
  const weight = `${formatNumber(bar)} ${es.app.units[unit]}`;
  return unit === "KG" && bar === 10 ? interpolate(es.gym.ez, { weight }) : weight;
}
