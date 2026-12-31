// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { daysBetween, isHarder, orderedResults, performance, readyToIncrease, resultsBySet, allAtCeiling, workWeight } from "./session";
import { detectStall } from "./suggest";
import { RETURN_BREAK_DAYS } from "./thresholds";
import type { Alert, AlertCode, RoutineExerciseConfig, SessionResult, SetEntry, Target, TargetContext } from "./types";

/**
 * Avisos de un ejercicio con lo registrado hoy (`current`) y las sesiones previas. Nunca bloquean
 * el registro. Los avisos de fase por ritmo de peso (`FAST_LOSS_WITH_STRENGTH_DROP`) salen de
 * `evaluateBodyPhase`, no de aquí.
 * @complexity O(n) en las series de las últimas sesiones
 */
export function evaluateExercise(
  config: RoutineExerciseConfig,
  current: SetEntry[],
  history: SessionResult[],
  context: TargetContext,
): Alert[] {
  if (current.length === 0) return [];
  const alert = (code: AlertCode, params: Alert["params"] = {}): Alert => ({
    code,
    exerciseId: config.exerciseId,
    params,
  });
  const today: SessionResult = { localDate: context.today, sets: current, excluded: context.isDeload };
  const { min, max } = config.repRange;
  const alerts: Alert[] = [];

  // Solo la última serie hecha: es la que todavía sirve para decidir la siguiente (REQ-ENG-11).
  const setNumber = Math.max(...current.map((e) => e.setNumber));
  const { reps } = resultsBySet(today).get(setNumber)!;
  const sidesDone = config.laterality !== "UNILATERAL" || current.filter((e) => e.setNumber === setNumber).length > 1;
  // En descarga o con cansancio no se propone subir, y con todo en el techo ya lo dice el aviso de subir.
  const mayRise = !context.isDeload && context.fatigue !== "TIRED" && !readyToIncrease(config, today);
  if (sidesDone && reps < min) alerts.push(alert("BELOW_RANGE", { setNumber, reps, min, max }));
  if (sidesDone && reps > max && mayRise) alerts.push(alert("ABOVE_RANGE", { setNumber, reps, min, max }));

  const done = orderedResults(today).length;
  if (context.closing === true && done < config.sets) {
    alerts.push(alert("MISSING_SETS", { done, planned: config.sets }));
  }

  // Los ejercicios por tiempo no avisan de subir: su meta va por segundos, no por escalera.
  const unloadedBodyweight = config.equipmentType === "BODYWEIGHT" && workWeight(today) === 0;
  if (config.measure === "REPS") {
    if (unloadedBodyweight) {
      if (allAtCeiling(config, today)) alerts.push(alert("READY_TO_ADD_LOAD"));
    } else if (readyToIncrease(config, today)) {
      alerts.push(alert("READY_TO_INCREASE"));
    }
  }

  // En el techo del rango toca subir, no estancarse.
  if (!readyToIncrease(config, today) && detectStall(config, [today, ...history], context.ageBand)) {
    if (context.phase === "CUT") {
      if (heldStrength(config, today, history)) alerts.push(alert("STRENGTH_HELD"));
    } else {
      alerts.push(alert("STALL"));
    }
  }

  const latest = history[0];
  if (latest !== undefined && daysBetween(latest.localDate, context.today) >= RETURN_BREAK_DAYS) {
    alerts.push(alert("RETURNING_AFTER_BREAK"));
  }
  return alerts;
}

/** En definición, mantener la fuerza es progreso: el rendimiento a ese peso no cayó. */
function heldStrength(config: RoutineExerciseConfig, today: SessionResult, history: SessionResult[]): boolean {
  const previous = history.find((s) => !s.excluded);
  if (previous === undefined) return false;
  const now = workWeight(today);
  const before = workWeight(previous);
  if (now === before) return performance(config, today) >= performance(config, previous);
  return isHarder(config, now, before);
}

function offerAlert(offer: NonNullable<Target["offer"]>): AlertCode {
  switch (offer.kind) {
    case "FAILED_JUMP":
      return "FAILED_JUMP";
    case "RESET":
      return offer.because === "WORSENING" ? "WORSENING" : "RESET_SUGGESTED";
    case "CHANGE_STIMULUS":
      return "CHANGE_RANGE_OR_VARIANT";
  }
}

/** Aviso que acompaña a una sugerencia que pide una decisión de la persona (volver, reiniciar o cambiar). */
export function alertsFromTarget(exerciseId: string, target: Target): Alert[] {
  if (target.offer === undefined) return [];
  return [{ code: offerAlert(target.offer), exerciseId, params: { reason: target.reason } }];
}
