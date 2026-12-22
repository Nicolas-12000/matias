// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { useState } from "react";
import type { Point } from "./progress-data";
import { shiftDate } from "./workout-text";

export type DateWindow = { from: string; to: string };
const DAY_MS = 86_400_000;
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
/** Menos que esto no muestra una tendencia. */
const MIN_DAYS = 14;

/** Mueve o estira la ventana sin salirse de la historia ni cerrarse del todo. */
export function moveWindow(at: DateWindow, change: { from?: number; to?: number }, bounds: DateWindow): DateWindow {
  const size = daysBetween(at.from, at.to);
  if (change.from !== undefined && change.to !== undefined) {
    const shift = Math.max(daysBetween(at.from, bounds.from), Math.min(daysBetween(at.to, bounds.to), change.from));
    return { from: shiftDate(at.from, shift), to: shiftDate(at.to, shift) };
  }
  if (change.from !== undefined) return { ...at, from: shiftDate(at.from, Math.max(daysBetween(at.from, bounds.from), Math.min(size - MIN_DAYS, change.from))) };
  return { ...at, to: shiftDate(at.to, Math.min(daysBetween(at.to, bounds.to), Math.max(MIN_DAYS - size, change.to ?? 0))) };
}

/** Parte visible de una historia larga. Empieza en el periodo elegido arriba y desde ahí la persona la mueve. */
export function useChartWindow(points: Point[], days: number | null, today: string) {
  const [moved, setMoved] = useState<DateWindow | null>(null);
  const first = points[0]?.date ?? today;
  // Al menos el mínimo: con dos días de historia la franja no tendría de dónde agarrarse.
  const bounds: DateWindow = { from: daysBetween(first, today) < MIN_DAYS ? shiftDate(today, -MIN_DAYS) : first, to: today };
  const start = days === null ? bounds.from : shiftDate(today, -days);
  const at = moved ?? { from: start < bounds.from ? bounds.from : start, to: today };
  const inside = <T extends Point>(list: T[]) => list.filter((p) => p.date >= at.from && p.date <= at.to);
  return { at, bounds, inside, set: setMoved };
}
