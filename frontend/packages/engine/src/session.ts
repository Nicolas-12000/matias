// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { RoutineExerciseConfig, SessionResult } from "./types";

/** Lectura de sesiones compartida por las sugerencias y los avisos. No es parte de la API pública. */
/** Resultado de una serie: peso y reps. En unilaterales rinde el lado más débil. */
export type SetResult = { weight: number; reps: number };

const MS_PER_DAY = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

/** Series de una sesión por número de serie; con dos lados, vale el más débil. */
export function resultsBySet(session: SessionResult): Map<number, SetResult> {
  const bySet = new Map<number, SetResult>();
  for (const entry of session.sets) {
    const current = bySet.get(entry.setNumber);
    bySet.set(entry.setNumber, {
      weight: entry.weight,
      reps: current === undefined ? entry.reps : Math.min(current.reps, entry.reps),
    });
  }
  return bySet;
}

export function orderedResults(session: SessionResult): SetResult[] {
  return [...resultsBySet(session)].sort(([a], [b]) => a - b).map(([, result]) => result);
}

/** Peso de trabajo: el de la serie 1 (la serie tope en TOP_SET_BACKOFF). */
export function workWeight(session: SessionResult): number {
  return resultsBySet(session).get(1)?.weight ?? orderedResults(session)[0]?.weight ?? 0;
}

/** Rendimiento: suma de reps en STRAIGHT; reps de la serie tope en TOP_SET_BACKOFF. */
export function performance(config: RoutineExerciseConfig, session: SessionResult): number {
  const results = orderedResults(session);
  return config.setScheme === "TOP_SET_BACKOFF"
    ? (results[0]?.reps ?? 0)
    : results.reduce((sum, r) => sum + r.reps, 0);
}

/** Las sesiones de descarga y de vuelta de pausa no deciden subidas ni estancamientos. */
export function countable(history: SessionResult[]): SessionResult[] {
  const eligible = history.filter((s) => !s.excluded);
  return eligible.length > 0 ? eligible : history;
}

/** En asistidos, menos peso es más difícil. */
export function isHarder(config: RoutineExerciseConfig, a: number, b: number): boolean {
  return config.loadDirection === "ASSISTED" ? a < b : a > b;
}

/** ¿Toca subir? Cada esquema tiene su condición. */
export function readyToIncrease(config: RoutineExerciseConfig, last: SessionResult): boolean {
  const { min, max } = config.repRange;
  const results = resultsBySet(last);
  if (results.size < config.sets) return false;
  const list = orderedResults(last);
  if (config.setScheme === "TOP_SET_BACKOFF") {
    return list[0]!.reps >= max && list.slice(1).every((r) => r.reps >= min);
  }
  return list.every((r) => r.reps >= max);
}

export function allAtCeiling(config: RoutineExerciseConfig, last: SessionResult): boolean {
  const results = resultsBySet(last);
  return results.size >= config.sets && orderedResults(last).every((r) => r.reps >= config.repRange.max);
}

/** Suma días a una fecha local `YYYY-MM-DD`. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}
