// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { buildWeightLadder, computeBackoffWeight, nextLadderStep, previousLadderStep, roundDownAvailable } from "./ladder";
import { estimateRepsAtWeight, possibleWeights } from "./profile";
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
import { effectiveLoad } from "./strength";
import {
  CALIBRATION_SESSIONS,
  FAILED_JUMP_SESSIONS,
  LONG_BREAK_DAYS,
  NEW_GYM_MACHINE_FACTOR,
  paramsFor,
  RETURN_BREAK_DAYS,
  SECONDS_STEP,
  STALL_RESETS_BEFORE_CHANGE,
} from "./thresholds";
import { estimateOneRepMax } from "./warmup";
import type {
  AgeBand,
  EquipmentProfile,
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

/**
 * Una sesión con el chequeo "Cansado" que no superó a la anterior que cuenta no es evidencia de
 * estancamiento ni de empeoramiento: el cansancio la explica. Una que sí mejoró se conserva entera,
 * y en estadísticas y récords nunca se descarta nada. Así declarar cansancio no puede inflar ni
 * frenar la progresión.
 * @complexity O(n) en las sesiones recibidas
 */
export function withoutTiredSetbacks(config: RoutineExerciseConfig, history: SessionResult[]): SessionResult[] {
  return history.filter((session, i) => {
    if (!session.tired || session.excluded) return true;
    const previous = history.slice(i + 1).find((s) => !s.excluded);
    return previous === undefined || strengthScore(config, session) > strengthScore(config, previous);
  });
}

/** ¿Hubo una pausa entre dos sesiones seguidas? Lo de antes de una pausa no dice cómo va lo de después. */
export const isBreak = (older: SessionResult, newer: SessionResult): boolean =>
  daysBetween(older.localDate, newer.localDate) >= RETURN_BREAK_DAYS;

/**
 * Sesiones que cuentan (sin descargas ni vueltas de pausa) dentro de la ventana, desde `start`. Se corta
 * en una pausa y donde el peso bajó: tras un paso atrás se compara contra el nuevo punto de partida.
 */
function stallWindow(config: RoutineExerciseConfig, history: SessionResult[], start: number, windowDays: number): SessionResult[] {
  const window: SessionResult[] = [];
  for (let i = start; i < history.length; i += 1) {
    const session = history[i]!;
    if (i > start && isBreak(session, history[i - 1]!)) break;
    if (session.excluded) continue;
    const newer = window[window.length - 1];
    if (newer !== undefined && isHarder(config, workWeight(session), workWeight(newer))) break;
    if (newer !== undefined && daysBetween(session.localDate, window[0]!.localDate) > windowDays) break;
    window.push(session);
  }
  return window;
}

const weightsOf = (session: SessionResult): number[] => orderedResults(session).map((r) => r.weight);
const sameWeights = (a: SessionResult, b: SessionResult): boolean => {
  const other = weightsOf(b);
  return weightsOf(a).length === other.length && weightsOf(a).every((w, i) => w === other[i]);
};

/** Mejora: más peso, más series en el peso nuevo, mejor marca o, con los mismos pesos, más repeticiones en total. */
function improvedOver(config: RoutineExerciseConfig, session: SessionResult, base: SessionResult): boolean {
  if (workWeight(session) !== workWeight(base)) return isHarder(config, workWeight(session), workWeight(base));
  if (strengthScore(config, session) > strengthScore(config, base)) return true;
  if (config.setScheme !== "STRAIGHT") return false;
  if (sameWeights(session, base)) return performance(config, session) > performance(config, base);
  const [now, before] = [weightsOf(session), weightsOf(base)];
  return now.length === before.length && isHarder(config, now.reduce((a, b) => a + b, 0), before.reduce((a, b) => a + b, 0));
}

/** Estancamiento mirando desde `history[start]`; recorre la ventana y no el historial completo. */
function stalledFrom(config: RoutineExerciseConfig, history: SessionResult[], start: number, band: AgeBand | undefined): boolean {
  const params = paramsFor(band);
  const window = stallWindow(config, history.filter((s) => !s.adapting), start, params.stallWindowDays);
  if (window.length < params.stallMinSessions) return false;
  const first = window[window.length - 1]!;
  return !window.slice(0, -1).some((session) => improvedOver(config, session, first));
}

/**
 * Estancamiento por tiempo (REQ-ENG-8): al menos `stallMinSessions` sesiones en los últimos
 * `stallWindowDays` días contados desde la última y ninguna mejora a la primera de la ventana. Las
 * sesiones de descarga y de vuelta de pausa no cuentan, ni lo anterior a una pausa o a una bajada de peso.
 * @complexity O(w) en las sesiones de la ventana, no en todo el historial
 */
export function detectStall(config: RoutineExerciseConfig, history: SessionResult[], band?: AgeBand): boolean {
  const evidence = withoutTiredSetbacks(config, history);
  return stalledFrom(config, evidence, 0, band);
}

/** Peso de cada serie: lo que se hizo la última vez; lo que faltó sale del peso de trabajo. */
function setWeights(
  config: RoutineExerciseConfig,
  ladder: WeightLadder,
  profile: EquipmentProfile | null,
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
        : computeBackoffWeight(top, config.backoffPercent, ladder, profile);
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

/** Peso más exigente de una sesión: el más alto, o el más bajo en asistidos. */
function hardestWeight(config: RoutineExerciseConfig, session: SessionResult): number {
  const weights = orderedResults(session).map((r) => r.weight);
  return config.loadDirection === "ASSISTED" ? Math.min(...weights) : Math.max(...weights);
}

/** Todas las series a ese peso quedaron bajo el mínimo del rango. */
function underMinimumAt(config: RoutineExerciseConfig, session: SessionResult, weight: number): boolean {
  const atWeight = orderedResults(session).filter((r) => r.weight === weight);
  return atWeight.length > 0 && atWeight.every((r) => r.reps < config.repRange.min);
}

/**
 * Salto fallido: las series que subieron de peso quedaron bajo el mínimo `FAILED_JUMP_SESSIONS` sesiones
 * seguidas. Devuelve el peso anterior más cercano (el escalón al que se volvería), o null si no hay.
 */
function failedJumpBack(config: RoutineExerciseConfig, counted: SessionResult[]): number | null {
  const recent = counted.slice(0, FAILED_JUMP_SESSIONS);
  if (recent.length < FAILED_JUMP_SESSIONS) return null;
  const raised = hardestWeight(config, recent[0]!);
  if (!recent.every((s) => underMinimumAt(config, s, raised))) return null;
  const lighter = counted
    .slice(1, FAILED_JUMP_SESSIONS + 2)
    .flatMap((s) => orderedResults(s).map((r) => r.weight))
    .filter((w) => isHarder(config, raised, w));
  if (lighter.length === 0) return null;
  return config.loadDirection === "ASSISTED" ? Math.min(...lighter) : Math.max(...lighter);
}

/** Peor rendimiento dos sesiones seguidas al mismo peso. */
export function worsening(config: RoutineExerciseConfig, counted: SessionResult[]): boolean {
  const [a, b, c] = counted;
  if (a === undefined || b === undefined || c === undefined) return false;
  // En una subida escalonada las reps totales bajan porque hay más series en el peso nuevo: no es empeorar.
  return (
    sameWeights(a, b) &&
    sameWeights(b, c) &&
    !isBreak(b, a) &&
    !isBreak(c, b) &&
    performance(config, a) < performance(config, b) &&
    performance(config, b) < performance(config, c)
  );
}

/** Reinicio de un escalón: el porcentaje redondeado a lo que hay; si no cambia, el escalón anterior. */
function resetWeight(config: RoutineExerciseConfig, ladder: WeightLadder, profile: EquipmentProfile | null, weight: number, percent: number): number | null {
  if (config.loadDirection === "ASSISTED") return nextLadderStep(ladder, weight);
  const rounded = roundDownAvailable(ladder, profile, weight * (1 - percent / 100));
  return rounded < weight ? rounded : previousLadderStep(ladder, weight);
}

function resetOffer(
  config: RoutineExerciseConfig,
  ladder: WeightLadder,
  profile: EquipmentProfile | null,
  last: SessionResult,
  percent: number,
  because: "STALL" | "WORSENING",
): TargetOffer | undefined {
  const lastWork = workWeight(last);
  const top = resetWeight(config, ladder, profile, lastWork, percent);
  if (top === null) return undefined;
  const min = config.repRange.min;
  return {
    kind: "RESET",
    because,
    sets: build(setWeights(config, ladder, profile, last, config.sets, top), Array(config.sets).fill(min)),
  };
}

/** Etapas del estancamiento que importan: ninguno, el primero, o dos o más seguidos. */
const MAX_STALL_RUN = 2;

/** Estancamientos seguidos hasta hoy, hasta `MAX_STALL_RUN`. */
function stallRun(config: RoutineExerciseConfig, history: SessionResult[], band: AgeBand | undefined): number {
  let run = 0;
  while (run < MAX_STALL_RUN && stalledFrom(config, history, run, band)) run += 1;
  return run;
}

/** Veces que ya se bajó desde el peso de hoy o uno más difícil: volver a bajar no lo destrabó. Bajar por una pausa no es un intento. */
function resetsAt(config: RoutineExerciseConfig, counted: SessionResult[]): number {
  const today = workWeight(counted[0]!);
  return counted.filter((session, i) => {
    const newer = counted[i - 1];
    return newer !== undefined && !isBreak(session, newer) && isHarder(config, workWeight(session), workWeight(newer)) && !isHarder(config, today, workWeight(session));
  }).length;
}

/** Siguiente peso disponible: el del perfil de equipo si lo da; si no, la escalera aprendida. */
function nextAvailable(ladder: WeightLadder, profile: EquipmentProfile | null, weight: number): number | null {
  if (profile !== null) {
    const reach = profile.equipment === "BARBELL" ? weight + 4 * Math.max(0, ...profile.plates) : Infinity;
    const above = possibleWeights(profile, reach).find((w) => w > weight);
    if (above !== undefined) return above;
  }
  return nextLadderStep(ladder, weight);
}

/** Parte del peso corporal que se mueve junto con lo registrado; 0 si no aplica o no se conoce (REQ-GYM-16). */
const bodyLoad = (config: RoutineExerciseConfig, context: TargetContext): number =>
  config.loadDirection === "ADDED" ? (effectiveLoad(config, 0, context.bodyWeight ?? null) ?? 0) : 0;

/** Mejor 1RM estimado de la sesión, con la parte del cuerpo que se mueve. */
function bestOneRepMax(session: SessionResult, body: number): number {
  return Math.max(...orderedResults(session).map((r) => estimateOneRepMax(r.weight + body, r.reps)));
}

/** El mayor peso con el que el 1RM estimado aún da el mínimo del rango: `estimateRepsAtWeight` al revés, en lo que hay. */
const heaviestInRange = (config: RoutineExerciseConfig, oneRepMax: number, body: number, ladder: WeightLadder, profile: EquipmentProfile | null): number =>
  roundDownAvailable(ladder, profile, oneRepMax / (1 + config.repRange.min / 30) - body);

/** Subida escalonada en curso: las primeras series ya están en el peso nuevo y el resto en el anterior. */
type StagedState = { raised: number; base: number; raisedCount: number };

function stagedState(
  config: RoutineExerciseConfig,
  last: SessionResult,
  ladder: WeightLadder,
  profile: EquipmentProfile | null,
): StagedState | null {
  if (config.setScheme !== "STRAIGHT" || config.measure !== "REPS" || config.loadDirection !== "ADDED") return null;
  const results = resultsBySet(last);
  const weights = Array.from({ length: config.sets }, (_, i) => results.get(i + 1)?.weight);
  const present = weights.filter((w): w is number => w !== undefined);
  if (present.length === 0) return null;
  const raised = Math.max(...present);
  const base = Math.min(...present);
  if (raised === base) return null;
  const raisedCount = weights.filter((w) => w === raised).length;
  const isPrefix = weights.every((w, i) => (i < raisedCount ? w === raised : w !== raised));
  // El peso nuevo tiene que ser justo el siguiente disponible; si no, no es un salto escalonado.
  return isPrefix && nextAvailable(ladder, profile, base) === raised ? { raised, base, raisedCount } : null;
}

/** Siguiente sesión de una subida escalonada: sube una serie más solo si todas las ya subidas llegaron al mínimo. */
function continueStaged(
  config: RoutineExerciseConfig,
  last: SessionResult,
  staged: StagedState,
  tired: boolean,
): Target {
  const { min, max } = config.repRange;
  const results = resultsBySet(last);
  const raisedReached = Array.from({ length: staged.raisedCount }, (_, i) => results.get(i + 1)?.reps ?? 0).every(
    (reps) => reps >= min,
  );
  const goesUp = raisedReached && !tired && staged.raisedCount < config.sets;
  const target = staged.raisedCount + (goesUp ? 1 : 0);
  const sets = Array.from({ length: config.sets }, (_, i): SetTarget => {
    const previous = results.get(i + 1)?.reps;
    const newlyRaised = goesUp && i === staged.raisedCount;
    return {
      weight: i < target ? staged.raised : staged.base,
      repGoal: newlyRaised || previous === undefined ? min : clamp(previous + 1, min, max),
    };
  });
  return { reason: "STAGED_INCREASE", sets };
}

/**
 * Cómo se sube cuando toca: todo de una vez (`INCREASE`) o una serie por sesión (`STAGED_INCREASE`) si,
 * con el siguiente peso, el 1RM estimado ya no alcanza el mínimo del rango o la edad pide subir de a poco (`gradual`). La serie tope de
 * `TOP_SET_BACKOFF` nunca se escalona, y tampoco los asistidos ni los ejercicios por tiempo.
 */
function planIncrease(
  config: RoutineExerciseConfig,
  last: SessionResult,
  next: number,
  gradual: boolean,
  body: number,
): "INCREASE" | "STAGED_INCREASE" {
  const comparable = config.setScheme === "STRAIGHT" && config.measure === "REPS" && config.loadDirection === "ADDED";
  return comparable && config.sets > 1 && (gradual || estimateRepsAtWeight(bestOneRepMax(last, body), next + body) < config.repRange.min)
    ? "STAGED_INCREASE"
    : "INCREASE";
}

const FIRST_TIME_STEP = 5;

/** Contexto sin historial propio: contexto nuevo, referencia de otro gimnasio, o primera vez. */
function firstInContext(
  config: RoutineExerciseConfig,
  ladder: WeightLadder,
  profile: EquipmentProfile | null,
  context: TargetContext,
): Target {
  const { min } = config.repRange;
  const sameGoals = Array(config.sets).fill(min);
  const previous = context.fallbackHistory?.find((s) => s.sets.length > 0);
  if (previous !== undefined) {
    // Asistidos, por tiempo y sin lastre no tienen un 1RM comparable: se parte de lo último que se usó.
    if (config.loadDirection === "ASSISTED" || config.measure === "SECONDS" || workWeight(previous) === 0) {
      return { reason: "NEW_CONTEXT", sets: build(Array(config.sets).fill(workWeight(previous)), sameGoals) };
    }
    const body = bodyLoad(config, context);
    // Este contexto no tiene pesos propios: en máquinas se conocen los que se usaron en los otros.
    const known = ladder.steps.length > 0 ? ladder : buildWeightLadder(context.fallbackHistory!, ladder.increment);
    const weight = heaviestInRange(config, bestOneRepMax(previous, body), body, known, profile);
    return { reason: "NEW_CONTEXT", sets: build(Array(config.sets).fill(weight), sameGoals) };
  }
  const ref = context.gymReference;
  const machine = config.equipmentType === "MACHINE" || config.equipmentType === "CABLE";
  if (machine && ref != null && ref.unit !== "MACHINE_UNITS" && (profile === null || profile.unit === ref.unit)) {
    const raw = ref.lastWorkWeight * NEW_GYM_MACHINE_FACTOR;
    const weight =
      ladder.steps.length > 0 ? roundDownAvailable(ladder, profile, raw) : Math.floor(raw / FIRST_TIME_STEP) * FIRST_TIME_STEP;
    return { reason: "NEW_GYM_REFERENCE", sets: build(Array(config.sets).fill(weight), sameGoals) };
  }
  return { reason: "FIRST_TIME", sets: build(Array(config.sets).fill(null), sameGoals) };
}

/**
 * En las sesiones 2 y 3 del ejercicio, si se superó el máximo, se sube al mayor peso disponible con el
 * que el 1RM estimado aún da el mínimo del rango (puede ser más de un escalón, hasta el doble). Si no, `next`.
 */
function calibrationJump(
  config: RoutineExerciseConfig,
  history: SessionResult[],
  last: SessionResult,
  ladder: WeightLadder,
  profile: EquipmentProfile | null,
  next: number,
  body: number,
): number {
  const comparable = config.setScheme === "STRAIGHT" && config.measure === "REPS" && config.loadDirection === "ADDED";
  const overshoot = orderedResults(last).some((r) => r.reps > config.repRange.max);
  if (!comparable || !overshoot || history.length >= CALIBRATION_SESSIONS) return next;
  const fitting = heaviestInRange(config, bestOneRepMax(last, body), body, ladder, profile);
  return Math.max(next, Math.min(fitting, roundDownAvailable(ladder, profile, workWeight(last) * 2)));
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
  profile: EquipmentProfile | null,
  context: TargetContext,
): Target {
  const { min, max } = config.repRange;
  const params = paramsFor(context.ageBand);
  const latest = history[0];
  if (latest === undefined || latest.sets.length === 0) {
    return firstInContext(config, ladder, profile, context);
  }

  // El objetivo parte de lo que de verdad pasó; el cansancio solo se quita de la evidencia negativa.
  const last = recentCounted(history)[0] ?? latest;
  const evidence = withoutTiredSetbacks(config, history);
  const counted = recentCounted(evidence);
  const lastWork = workWeight(last);
  const body = bodyLoad(config, context);
  const atMin = (count: number): number[] => Array(count).fill(min);

  if (daysBetween(latest.localDate, context.today) >= RETURN_BREAK_DAYS) {
    // Es el único caso en que el motor baja solo; en asistidos, "más fácil" es más asistencia.
    const top =
      config.loadDirection === "ASSISTED"
        ? (nextLadderStep(ladder, lastWork) ?? lastWork)
        : Math.min(lastWork, roundDownAvailable(ladder, profile, lastWork * params.returnLoadFactor));
    return {
      reason: "RETURN_AFTER_BREAK",
      sets: build(setWeights(config, ladder, profile, last, config.sets, top), atMin(config.sets)),
    };
  }

  if (context.isDeload) {
    const count = Math.ceil(config.sets / 2);
    return { reason: "DELOAD", sets: build(setWeights(config, ladder, profile, last, count), atMin(count)) };
  }

  const weightList = setWeights(config, ladder, profile, last, config.sets);

  // Después de volver de una pausa manda lo que se logró ese día: se retoma el peso de antes si todo quedó en el
  // rango y, tras una pausa larga, si además esa marca alcanza para él.
  const beforeReturn = history[1];
  if (latest.excluded && beforeReturn !== undefined && isBreak(beforeReturn, latest)) {
    const recovered = orderedResults(latest).every((r) => r.reps >= min)
      && (daysBetween(beforeReturn.localDate, latest.localDate) < LONG_BREAK_DAYS || estimateRepsAtWeight(bestOneRepMax(latest, body), lastWork + body) >= min);
    return recovered
      ? { reason: "HOLD", sets: build(weightList, atMin(config.sets)) }
      : { reason: "HOLD", sets: build(setWeights(config, ladder, profile, latest, config.sets), stepGoals(config, latest)) };
  }

  const back = failedJumpBack(config, counted);
  if (back !== null) {
    return {
      reason: "FAILED_JUMP",
      sets: build(weightList, stepGoals(config, last)),
      offer: { kind: "FAILED_JUMP", sets: build(Array(config.sets).fill(back), Array(config.sets).fill(max)) },
    };
  }

  if (worsening(config, counted)) {
    return {
      reason: "RESET",
      sets: build(weightList, sameGoals(config, last)),
      offer: resetOffer(config, ladder, profile, last, params.stallResetPercent, "WORSENING"),
    };
  }

  const bodyweightOrTimed = (config.equipmentType === "BODYWEIGHT" && lastWork === 0) || config.measure === "SECONDS";
  if (bodyweightOrTimed) {
    if (allAtCeiling(config, last)) {
      return { reason: "ADD_LOAD", sets: build(weightList, Array(config.sets).fill(max)) };
    }
    return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };
  }

  const staged = stagedState(config, last, ladder, profile);
  if (staged !== null) return continueStaged(config, last, staged, context.fatigue === "TIRED");

  if (context.fatigue !== "TIRED" && readyToIncrease(config, last)) {
    const next =
      config.loadDirection === "ASSISTED" ? previousLadderStep(ladder, lastWork) : nextAvailable(ladder, profile, lastWork);
    if (next !== null) {
      if (planIncrease(config, last, next, params.gradualIncrease, body) === "STAGED_INCREASE") {
        const sets = build(
          weightList.map((w, i) => (i === 0 ? next : w)),
          weightList.map((_, i) => (i === 0 ? min : clamp((resultsBySet(last).get(i + 1)?.reps ?? max) + 1, min, max))),
        );
        return { reason: "STAGED_INCREASE", sets };
      }
      const jump = calibrationJump(config, history, last, ladder, profile, next, body);
      return { reason: "INCREASE", sets: build(setWeights(config, ladder, profile, last, config.sets, jump), atMin(config.sets)) };
    }
    // Toca subir y no se conoce el siguiente peso: la pantalla pide el salto. No es un estancamiento.
    return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };
  }

  const run = stallRun(config, evidence, context.ageBand);
  if (run === 0) return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };

  const goalsNow = sameGoals(config, last);
  if (resetsAt(config, counted) >= STALL_RESETS_BEFORE_CHANGE || (run >= 2 && context.longRoutine)) {
    return { reason: "STALL", sets: build(weightList, goalsNow), offer: { kind: "CHANGE_STIMULUS" } };
  }
  if (run >= 2) {
    return {
      reason: "RESET",
      sets: build(weightList, goalsNow),
      offer: resetOffer(config, ladder, profile, last, params.stallResetPercent, "STALL"),
    };
  }
  return { reason: "STALL", sets: build(weightList, goalsNow) };
}
