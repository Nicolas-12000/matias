// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { addDays, daysBetween } from "./session";
import { ADAPTATION_WEEKS, ROUTINE_REVIEW_WEEKS } from "./thresholds";

/** Desde cuándo se sigue la rutina: lo más antiguo entre el mes escrito (YYYY-MM) y el primer entreno (REQ-ROUTINE-11). */
export function routineStart(month: string | null, firstWorkout: string | null, today: string): string {
  // Del mes solo es seguro su último día: contar desde el primero daría semanas que quizá no pasaron.
  const lastDay = month && new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
  return [today, lastDay, firstWorkout].filter((d): d is string => Boolean(d)).sort((a, b) => a.localeCompare(b))[0]!;
}

/** Primer día cuyas sesiones cuentan para un estancamiento (REQ-ROUTINE-12). */
export const adaptedOn = (start: string): string => addDays(start, ADAPTATION_WEEKS * 7);
/** ¿Ya lleva tanto que conviene variar antes que reiniciar el peso? (REQ-ROUTINE-13) */
export const isLongRoutine = (start: string, today: string): boolean => daysBetween(start, today) >= ROUTINE_REVIEW_WEEKS * 7;
