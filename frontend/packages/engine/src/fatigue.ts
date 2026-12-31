// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { daysBetween, orderedResults } from "./session";
import { detectStall, isBreak, worsening } from "./suggest";
import {
  DROP_BASELINE_SESSIONS,
  DROP_EXCESS_POINTS,
  FATIGUE_MIN_CONTEXTS,
  FATIGUE_STALLED_SHARE,
  LOW_PERFORMANCE_BASELINE_SESSIONS,
  LOW_PERFORMANCE_PERCENT,
} from "./thresholds";
import type { AgeBand, Alert, RoutineExerciseConfig, SessionResult } from "./types";
import { estimateOneRepMax } from "./warmup";

export type FatigueSignal = "DROP_IN_SESSION" | "LOW_PERFORMANCE" | "DECLARED_FATIGUE";
export type ContextHistory = { key: string; config: RoutineExerciseConfig; history: SessionResult[] };

/** Mínimo de sesiones previas para comparar contra el nivel propio. */
const MIN_BASELINE = 3;
const WEEK_DAYS = 7;

/** Caída de reps dentro de la sesión, de 0 a 1: (serie 1 − última serie) / serie 1. Con pesos distintos no se comparan. */
function dropWithin(session: SessionResult): number | null {
  const results = orderedResults(session);
  if (results.some((r) => r.weight !== results[0]!.weight)) return null;
  const first = results[0];
  const last = results[results.length - 1];
  if (results.length < 2 || first === undefined || last === undefined || first.reps <= 0) return null;
  return (first.reps - last.reps) / first.reps;
}

function bestOneRepMax(session: SessionResult): number {
  return Math.max(0, ...orderedResults(session).map((r) => estimateOneRepMax(r.weight, r.reps)));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function signalsOf(config: RoutineExerciseConfig, counted: SessionResult[]): FatigueSignal[] {
  const latest = counted[0];
  if (latest === undefined) return [];
  const signals: FatigueSignal[] = [];
  const drop = dropWithin(latest);
  const drops = counted.slice(1, 1 + DROP_BASELINE_SESSIONS).map(dropWithin).filter((d): d is number => d !== null);
  if (drop !== null && drops.length >= 1) {
    const usual = drops.reduce((sum, d) => sum + d, 0) / drops.length;
    if ((drop - usual) * 100 >= DROP_EXCESS_POINTS) signals.push("DROP_IN_SESSION");
  }
  // En asistidos el número es la ayuda: usar menos es progreso y no un 1RM más bajo.
  const previous = config.loadDirection === "ASSISTED" ? [] : counted.slice(1, 1 + LOW_PERFORMANCE_BASELINE_SESSIONS).map(bestOneRepMax);
  if (previous.length >= MIN_BASELINE) {
    const usual = median(previous);
    if (usual > 0 && ((usual - bestOneRepMax(latest)) / usual) * 100 > LOW_PERFORMANCE_PERCENT) {
      signals.push("LOW_PERFORMANCE");
    }
  }
  if (latest.declaredFatigue === true) signals.push("DECLARED_FATIGUE");
  return signals;
}

/**
 * Señales de fatiga sin RIR: caída dentro de la sesión, rendimiento bajo tu nivel y cansancio
 * declarado, por contexto; y, con varios contextos de la semana estancados o empeorando, una
 * descarga general. Las sesiones excluidas (incompletas, descargas) no se comparan.
 * @complexity O(c · s) con c contextos y s sesiones recientes por contexto
 */
export function fatigueSignals(
  contexts: ContextHistory[],
  today: string,
  band?: AgeBand,
): { perContext: Map<string, FatigueSignal[]>; suggestDeload: boolean } {
  const perContext = new Map<string, FatigueSignal[]>();
  let ofTheWeek = 0;
  let flagged = 0;
  for (const { key, config, history } of contexts) {
    // Lo de antes de una pausa no es la referencia de cómo se está hoy.
    const pause = history.findIndex((s, i) => i > 0 && isBreak(s, history[i - 1]!));
    const counted = (pause < 0 ? history : history.slice(0, pause)).filter((s) => !s.excluded);
    perContext.set(key, signalsOf(config, counted));
    const latest = counted[0];
    if (latest === undefined || daysBetween(latest.localDate, today) > WEEK_DAYS) continue;
    ofTheWeek += 1;
    if (detectStall(config, history, band) || worsening(config, counted)) flagged += 1;
  }
  const suggestDeload = ofTheWeek >= FATIGUE_MIN_CONTEXTS && flagged / ofTheWeek >= FATIGUE_STALLED_SHARE;
  return { perContext, suggestDeload };
}

/** Avisos de fatiga: una señal aislada pide mantener hoy; la descarga general va aparte. */
export function fatigueAlerts(exerciseId: string, signals: FatigueSignal[], suggestDeload: boolean): Alert[] {
  const alerts: Alert[] = [];
  if (signals.length > 0) alerts.push({ code: "HOLD_TODAY", exerciseId, params: {} });
  if (suggestDeload) alerts.push({ code: "DELOAD_SUGGESTED", exerciseId, params: {} });
  return alerts;
}
