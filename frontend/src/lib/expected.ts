// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sin base de datos: la portada también dibuja esta línea y no debe descargar la app.
import { reviewedExpectedWeight, type BodyPhase, type PacePreferences } from "@matias/engine";
import type { Point } from "@/lib/progress-data";
import { shiftDate } from "@/lib/workout-text";

type Entry = { localDate: string; weightKg: number };
type Phase = { phase: BodyPhase; startedOn: string };

/** La línea de lo esperado desde que empezó la fase en curso (REQ-WEIGH-7). */
export function expectedFrom(entries: Entry[], phase: Phase | undefined, goalKg: number | null, from: string, today: string, prefs?: PacePreferences): Point[] | null {
  if (!phase) return null;
  const on = (date: string) => reviewedExpectedWeight(entries, phase.startedOn, phase.phase, date, today, goalKg, prefs);
  if (!on(today)) return null;
  // Cuatro semanas hacia adelante: así se ve desde el primer día qué se espera.
  const ahead = [1, 2, 3, 4].map((week) => shiftDate(today, week * 7));
  const dates = [...new Set([...entries.map((e) => e.localDate), today, ...ahead])].filter((d) => d >= phase.startedOn && d >= from).sort((a, b) => a.localeCompare(b));
  return dates.flatMap((date): Point[] => {
    const value = on(date);
    return !value || value.since > date ? [] : [{ date, value: value.kg }];
  });
}
