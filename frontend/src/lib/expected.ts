// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sin base de datos: la portada también dibuja esta línea y no debe descargar la app.
import { EXPECTED_WEEKLY_PERCENT, reviewedExpectedWeight, type BodyPhase } from "@matias/engine";
import type { Point } from "@/lib/progress-data";
import { shiftDate } from "@/lib/workout-text";

/** Lo esperado desde que empezó la fase en curso, y la franja de hoy (REQ-WEIGH-7). */
export type Expected = { points: Point[]; minKg: number; maxKg: number; phase: BodyPhase; at: (date: string) => number; weekly: { from: number; to: number }; inFourWeeks: number };

type Entry = { localDate: string; weightKg: number };
type Phase = { phase: BodyPhase; startedOn: string };

export function expectedFrom(entries: Entry[], phase: Phase | undefined, goalKg: number | null, from: string, today: string): Expected | null {
  if (!phase) return null;
  const on = (date: string) => reviewedExpectedWeight(entries, phase.startedOn, phase.phase, date, today, goalKg);
  const now = on(today);
  if (!now) return null;
  // Cuatro semanas hacia adelante: así se ve desde el primer día qué se espera.
  const ahead = [1, 2, 3, 4].map((week) => shiftDate(today, week * 7));
  const dates = [...new Set([...entries.map((e) => e.localDate), today, ...ahead])].filter((d) => d >= phase.startedOn && d >= from).sort();
  let since = "";
  const points = dates.flatMap((date): Point[] => {
    const value = on(date);
    if (!value || value.since > date) return [];
    const restart = since !== "" && value.since !== since;
    since = value.since;
    return [{ date, value: value.kg, restart }];
  });
  // Cuánto es, en kilos por semana, el ritmo de la fase para lo que pesa hoy.
  const rates = Object.values(EXPECTED_WEEKLY_PERCENT[phase.phase]).map((percent) => Math.round(Math.abs(percent * entries.at(-1)!.weightKg) / 10) / 10);
  const weekly = { from: Math.min(...rates), to: Math.max(...rates) };
  return { points, weekly, inFourWeeks: on(shiftDate(today, 28))!.kg, minKg: now.minKg, maxKg: now.maxKg, phase: phase.phase, at: (date) => on(date)!.kg };
}
