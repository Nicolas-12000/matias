// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { STRENGTH_STEADY_PERCENT } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import type { Strength } from "@/lib/progress-data";

const s = es.progress.strength;

/** La conclusión en una frase; con menos de tres sesiones no hay tendencia que afirmar. */
export function strengthTitle({ exercise, points }: Pick<Strength, "exercise" | "points">): string {
  if (!exercise || points.length < 3 || points[0]!.value === 0) return exercise?.name ?? s.title;
  const first = points[0]!;
  const last = points.at(-1)!;
  const change = (last.value / first.value - 1) * 100;
  const weeks = Math.max(1, Math.round((Date.parse(last.date) - Date.parse(first.date)) / (7 * 86_400_000)));
  const text = change > STRENGTH_STEADY_PERCENT ? s.up : change < -STRENGTH_STEADY_PERCENT ? s.down : s.steady;
  return interpolate(text, { name: exercise.name, percent: formatNumber(Math.round(Math.abs(change))), time: weeks === 1 ? s.week : interpolate(s.weeks, { n: weeks }) });
}
