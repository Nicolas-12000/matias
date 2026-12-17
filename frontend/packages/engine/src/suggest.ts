// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { computeBackoffWeight, nextLadderStep, previousLadderStep, roundDownToLadder } from "./ladder";
import {
  allAtCeiling,
  daysBetween,
  isHarder,
  orderedResults,
  performance,
  readyToIncrease,
  resultsBySet,
  workWeight,
} from "./session";
import {
  EXTEND_MAX_OVERSHOOT,
  paramsFor,
  RETURN_BREAK_DAYS,
  ROLLBACK_SESSIONS,
  SECONDS_STEP,
} from "./thresholds";
import { estimateOneRepMax } from "./warmup";
import type {
  AgeBand,
  RoutineExerciseConfig,
  SessionResult,
  SetTarget,
  Target,
  TargetContext,
  TargetOffer,
  WeightLadder,
} from "./types";









/** Puntaje de una sesión para comparar progreso: mejor 1RM estimado; en peso corporal sin lastre y por tiempo, las reps. */
function strengthScore(config: RoutineExerciseConfig, session: SessionResult): number {
  const results = orderedResults(session);
  if (config.measure === "SECONDS") return Math.max(0, ...results.map((r) => r.reps));
  if (config.loadDirection === "ASSISTED") {
    // Menos asistencia pesa más; a igual ayuda, más repeticiones.
    const lightest = Math.min(...results.map((r) => r.weight));
    return -lightest * 1000 + Math.max(...results.filter((r) => r.weight === lightest).map((r) => r.reps));
  }
  return Math.max(0, ...results.map((r) => (r.weight === 0 ? r.reps : estimateOneRepMax(r.weight, r.reps))));
}

/** Sesiones que cuentan (sin descargas ni vueltas de pausa) dentro de la ventana, desde `start` y antes de `end`. */
function stallWindow(history: SessionResult[], start: number, end: number, windowDays: number): SessionResult[] {
  const window: SessionResult[] = [];
  for (let i = start; i < Math.min(end, history.length); i += 1) {
    const session = history[i]!;
    if (session.excluded) continue;
    if (window.length > 0 && daysBetween(session.localDate, window[0]!.localDate) > windowDays) break;
    window.push(session);
  }
  return window;
}

/** Estancamiento mirando solo `history[start..end)`; recorre la ventana y no el historial completo. */
function stalledFrom(
  config: RoutineExerciseConfig,
  history: SessionResult[],
  start: number,
  end: number,
  band: AgeBand | undefined,
): boolean {
  const params = paramsFor(band);
  const window = stallWindow(history, start, end, params.stallWindowDays);
  if (window.length < params.stallMinSessions) return false;
  const first = window[window.length - 1]!;
  const baseline = strengthScore(config, first);
  // Subir de escalón cuenta como mejora aunque el 1RM estimado baje un poco por las reps.
  const improved = (s: SessionResult): boolean =>
    isHarder(config, workWeight(s), workWeight(first)) ||
    (workWeight(s) === workWeight(first) && strengthScore(config, s) > baseline);
  return !window.slice(0, -1).some(improved);
}

/**
 * Estancamiento por tiempo (REQ-ENG-8): al menos `stallMinSessions` sesiones en los últimos
 * `stallWindowDays` días contados desde la última y ninguna pesa más ni supera el puntaje de la
 * primera de la ventana. Las sesiones de descarga y de vuelta de pausa no cuentan.
 * @complexity O(w) en las sesiones de la ventana, no en todo el historial
 */
export function detectStall(config: RoutineExerciseConfig, history: SessionResult[], band?: AgeBand): boolean {
  return stalledFrom(config, history, 0, history.length, band);
}

/** Peso de cada serie: lo que se hizo la última vez; lo que faltó sale del peso de trabajo. */
function setWeights(
  config: RoutineExerciseConfig,
  ladder: WeightLadder,
  last: SessionResult,
  count: number,
  topOverride?: number,
): number[] {
  const results = resultsBySet(last);
  const top = topOverride ?? workWeight(last);
  const derived =
    config.setScheme === "STRAIGHT"
      ? top
      : config.loadDirection === "ASSISTED"
        ? (nextLadderStep(ladder, top) ?? top)
        : computeBackoffWeight(top, config.backoffPercent, ladder);
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    if (n === 1) return top;
    return topOverride === undefined ? (results.get(n)?.weight ?? derived) : derived;
  });
}

function build(weightList: Array<number | null>, goalList: number[]): SetTarget[] {
  return weightList.map((weight, i) => ({ weight, repGoal: goalList[i]! }));
}

/** Una meta nunca queda fuera del rango, aunque la última vez se haya quedado muy corta. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Meta de cada serie según la última vez: una más, hasta el techo; la que faltó apunta al mínimo. */
function stepGoals(config: RoutineExerciseConfig, last: SessionResult): number[] {
  const { min, max } = config.repRange;
  const step = config.measure === "SECONDS" ? SECONDS_STEP : 1;
  const results = resultsBySet(last);
  return Array.from({ length: config.sets }, (_, i) => {
    const previous = results.get(i + 1);
    return previous === undefined ? min : clamp(previous.reps + step, min, max);
  });
}

function sameGoals(config: RoutineExerciseConfig, last: SessionResult): number[] {
  const results = resultsBySet(last);
  const { min, max } = config.repRange;
  return Array.from({ length: config.sets }, (_, i) => clamp(results.get(i + 1)?.reps ?? min, min, max));
}



/** Sesiones recientes que se miran para saltos fallidos, empeoramientos y reinicios. */
const RECENT_SESSIONS = 40;

/** Las últimas sesiones que cuentan (sin descargas ni vueltas de pausa), sin recorrer todo el historial. */
function recentCounted(history: SessionResult[]): SessionResult[] {
  const recent: SessionResult[] = [];
  for (let i = 0; i < history.length && recent.length < RECENT_SESSIONS; i += 1) {
    if (!history[i]!.excluded) recent.push(history[i]!);
  }
  return recent;
}

/** Sesiones con la mitad o más de las series registradas bajo el mínimo del rango. */
function mostlyUnderMinimum(config: RoutineExerciseConfig, session: SessionResult): boolean {
  const under = orderedResults(session).filter((r) => r.reps < config.repRange.min).length;
  return under * 2 >= config.sets;
}

/** Un salto fallido: dos sesiones seguidas al mismo peso con la mayoría de series bajo el mínimo, tras una subida. */
function failedJump(config: RoutineExerciseConfig, counted: SessionResult[]): boolean {
  const recent = counted.slice(0, ROLLBACK_SESSIONS);
  const before = counted[ROLLBACK_SESSIONS];
  if (recent.length < ROLLBACK_SESSIONS || before === undefined) return false;
  const weight = workWeight(recent[0]!);
  return (
    recent.every((s) => workWeight(s) === weight && mostlyUnderMinimum(config, s)) &&
    isHarder(config, weight, workWeight(before))
  );
}

/** Peor rendimiento dos sesiones seguidas al mismo peso. */
function worsening(config: RoutineExerciseConfig, counted: SessionResult[]): boolean {
  const [a, b, c] = counted;
  if (a === undefined || b === undefined || c === undefined) return false;
  const weight = workWeight(a);
  return (
    workWeight(b) === weight &&
    workWeight(c) === weight &&
    performance(config, a) < performance(config, b) &&
    performance(config, b) < performance(config, c)
  );
}

/** Un escalón más fácil: más ayuda en asistidos, menos peso en los demás. */
function easierStep(config: RoutineExerciseConfig, ladder: WeightLadder, weight: number): number | null {
  return config.loadDirection === "ASSISTED" ? nextLadderStep(ladder, weight) : previousLadderStep(ladder, weight);
}

/** Reinicio de un escalón: el porcentaje redondeado a la escalera; si no cambia, el escalón anterior. */
function resetWeight(config: RoutineExerciseConfig, ladder: WeightLadder, weight: number, percent: number): number | null {
  if (config.loadDirection === "ASSISTED") return nextLadderStep(ladder, weight);
  const rounded = roundDownToLadder(ladder, weight * (1 - percent / 100));
  return rounded < weight ? rounded : previousLadderStep(ladder, weight);
}

function resetOffer(
  config: RoutineExerciseConfig,
  ladder: WeightLadder,
  last: SessionResult,
  percent: number,
): TargetOffer | undefined {
  const lastWork = workWeight(last);
  const top = resetWeight(config, ladder, lastWork, percent);
  if (top === null) return undefined;
  const min = config.repRange.min;
  return { kind: "RESET", sets: build(setWeights(config, ladder, last, config.sets, top), Array(config.sets).fill(min)) };
}

/** Etapas del estancamiento que importan: ninguno, el primero, o dos o más seguidos. */
const MAX_STALL_RUN = 2;

/** Estancamientos seguidos hasta hoy, hasta `MAX_STALL_RUN`. */
function stallRun(config: RoutineExerciseConfig, history: SessionResult[], band: AgeBand | undefined): number {
  let run = 0;
  while (run < MAX_STALL_RUN && stalledFrom(config, history, run, history.length, band)) run += 1;
  return run;
}

/** Posición (0 = la más reciente) de la primera sesión tras un reinicio: el peso bajó respecto de la anterior. */
function lastResetIndex(config: RoutineExerciseConfig, counted: SessionResult[]): number | undefined {
  for (let i = 0; i + 1 < counted.length; i += 1) {
    if (isHarder(config, workWeight(counted[i + 1]!), workWeight(counted[i]!))) return i;
  }
  return undefined;
}

/** Estancamientos seguidos (hasta `MAX_STALL_RUN`) que ocurrieron solo con sesiones posteriores al reinicio. */
function stallsPastReset(
  config: RoutineExerciseConfig,
  counted: SessionResult[],
  resetIndex: number,
  band: AgeBand | undefined,
): number {
  const minSessions = paramsFor(band).stallMinSessions;
  let run = 0;
  while (run < MAX_STALL_RUN && run + minSessions - 1 <= resetIndex && stalledFrom(config, counted, run, resetIndex + 1, band)) {
    run += 1;
  }
  return run;
}

/** Repeticiones que se harían con `weight` según el 1RM estimado de la mejor serie (Epley al revés). */
function estimatedReps(last: SessionResult, weight: number): number {
  const best = Math.max(...orderedResults(last).map((r) => estimateOneRepMax(r.weight, r.reps)));
  return Math.floor(30 * (best / weight - 1));
}

/**
 * Sugerencia de carga para la próxima sesión. Gana la primera regla que aplica: primera vez, vuelta de
 * pausa, descarga, salto fallido, empeoramiento, peso corporal o tiempo, subida (con salto grande),
 * estancamiento por etapas y mantener.
 * @complexity O(n) en las sesiones del ejercicio
 */
export function suggestNextTarget(
  config: RoutineExerciseConfig,
  history: SessionResult[],
  ladder: WeightLadder,
  context: TargetContext,
): Target {
  const { min, max } = config.repRange;
  const params = paramsFor(context.ageBand);
  const latest = history[0];
  if (latest === undefined || latest.sets.length === 0) {
    return { reason: "FIRST_TIME", sets: build(Array(config.sets).fill(null), Array(config.sets).fill(min)) };
  }

  const counted = recentCounted(history);
  const last = counted[0] ?? latest;
  const lastWork = workWeight(last);
  const atMin = (count: number): number[] => Array(count).fill(min);

  if (daysBetween(latest.localDate, context.today) >= RETURN_BREAK_DAYS) {
    // Es el único caso en que el motor baja solo; en asistidos, "más fácil" es más asistencia.
    const top =
      config.loadDirection === "ASSISTED"
        ? (nextLadderStep(ladder, lastWork) ?? lastWork)
        : roundDownToLadder(ladder, lastWork * params.returnLoadFactor);
    return {
      reason: "RETURN_AFTER_BREAK",
      sets: build(setWeights(config, ladder, last, config.sets, top), atMin(config.sets)),
    };
  }

  if (context.isDeload) {
    const count = Math.ceil(config.sets / 2);
    return { reason: "DELOAD", sets: build(setWeights(config, ladder, last, count), atMin(count)) };
  }

  if (failedJump(config, counted)) {
    const easier = easierStep(config, ladder, lastWork);
    if (easier !== null) {
      return {
        reason: "ROLLBACK",
        sets: build(setWeights(config, ladder, last, config.sets, easier), atMin(config.sets)),
      };
    }
  }

  const weightList = setWeights(config, ladder, last, config.sets);

  if (worsening(config, counted)) {
    return { reason: "WORSENING", sets: build(weightList, sameGoals(config, last)), offer: resetOffer(config, ladder, last, params.stallResetPercent) };
  }

  const bodyweightOrTimed = (config.equipmentType === "BODYWEIGHT" && lastWork === 0) || config.measure === "SECONDS";
  if (bodyweightOrTimed) {
    if (allAtCeiling(config, last)) {
      return { reason: "ADD_LOAD", sets: build(weightList, Array(config.sets).fill(max)) };
    }
    return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };
  }

  if (context.fatigue !== "TIRED" && readyToIncrease(config, last)) {
    const next =
      config.loadDirection === "ASSISTED" ? previousLadderStep(ladder, lastWork) : nextLadderStep(ladder, lastWork);
    if (next !== null) {
      const reps = config.loadDirection === "ASSISTED" ? max : estimatedReps(last, next);
      if (reps < min) return extendRange(config, next, reps, weightList);
      return { reason: "INCREASE", sets: build(setWeights(config, ladder, last, config.sets, next), atMin(config.sets)) };
    }
  }

  const run = stallRun(config, history, context.ageBand);
  if (run === 0) return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };

  const goalsNow = sameGoals(config, last);
  const resetIndex = lastResetIndex(config, counted);
  if (resetIndex !== undefined && stallsPastReset(config, counted, resetIndex, context.ageBand) >= 2) {
    return { reason: "STALL_RESET_SUGGESTED", sets: build(weightList, goalsNow), offer: { kind: "CHANGE_STIMULUS" } };
  }
  if (run >= 2) {
    return {
      reason: "STALL_RESET_SUGGESTED",
      sets: build(weightList, goalsNow),
      offer: resetOffer(config, ladder, last, params.stallResetPercent),
    };
  }
  return { reason: "STALL", sets: build(weightList, goalsNow) };
}

/** El siguiente escalón no alcanzaría el mínimo: pedir 1 o 2 repeticiones sobre el techo, o subir solo la serie tope. */
function extendRange(
  config: RoutineExerciseConfig,
  next: number,
  reps: number,
  weightList: number[],
): Target {
  const { min, max } = config.repRange;
  const overshoot = clamp(min - reps, 1, EXTEND_MAX_OVERSHOOT);
  const target: Target = {
    reason: "EXTEND_RANGE",
    sets: build(weightList, Array(config.sets).fill(max + overshoot)),
  };
  if (config.setScheme === "TOP_SET_BACKOFF") {
    const topOnly = weightList.map((weight, i) => (i === 0 ? next : weight));
    target.offer = { kind: "RAISE_TOP_SET_ONLY", sets: build(topOnly, Array(config.sets).fill(min)) };
  }
  return target;
}
