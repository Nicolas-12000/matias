// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { STRENGTH_STEADY_PERCENT } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import type { Point, Strength } from "@/lib/progress-data";

const s = es.progress.strength;

export function changeTitle(name: string, change: number, points: Point[]): string {
  const days = Math.round((Date.parse(points.at(-1)!.date) - Date.parse(points[0]!.date)) / 86_400_000);
  const weeks = Math.round(days / 7);
  const text = change > STRENGTH_STEADY_PERCENT ? s.up : change < -STRENGTH_STEADY_PERCENT ? s.down : s.steady;
  return interpolate(text, { name, percent: formatNumber(Math.round(Math.abs(change))), time: days === 1 ? s.day : days < 7 ? interpolate(s.days, { n: days }) : weeks === 1 ? s.week : interpolate(s.weeks, { n: weeks }) });
}

/** La conclusión en una frase; con menos de tres sesiones no hay tendencia que afirmar. */
export function strengthTitle({ exercise, points }: Pick<Strength, "exercise" | "points">): string {
  if (!exercise || points.length < 3 || points[0]!.value === 0) return exercise?.name ?? s.title;
  return changeTitle(exercise.name, (points.at(-1)!.value / points[0]!.value - 1) * 100, points);
}
