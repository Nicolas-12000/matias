import { computeBackoffWeight, nextLadderStep, previousLadderStep, roundDownToLadder } from "./ladder";
import {
  allAtCeiling,
  countable,
  daysBetween,
  isHarder,
  performance,
  readyToIncrease,
  resultsBySet,
  workWeight,
} from "./session";
import { RETURN_BREAK_DAYS, RETURN_LOAD_FACTOR, SECONDS_STEP, STALL_MIN_SESSIONS } from "./thresholds";
import type {
  RoutineExerciseConfig,
  SessionResult,
  SetTarget,
  Target,
  TargetContext,
  WeightLadder,
} from "./types";









/**
 * Estancamiento: ninguna de las dos últimas sesiones subió el peso ni mejoró a ese peso respecto de
 * la anterior. Pide al menos tres sesiones.
 * @complexity O(n) en las series de las tres últimas sesiones
 */
export function detectStall(config: RoutineExerciseConfig, history: SessionResult[]): boolean {
  const sessions = history.filter((s) => !s.excluded);
  if (sessions.length < STALL_MIN_SESSIONS) return false;
  const progressed = (newer: SessionResult, older: SessionResult): boolean => {
    const heavier = isHarder(config, workWeight(newer), workWeight(older));
    return heavier || (workWeight(newer) === workWeight(older) && performance(config, newer) > performance(config, older));
  };
  return !progressed(sessions[0]!, sessions[1]!) && !progressed(sessions[1]!, sessions[2]!);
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



/**
 * Sugerencia de carga para la próxima sesión. Gana la primera regla que aplica:
 * primera vez, vuelta de pausa, descarga, peso corporal o tiempo, subida, estancamiento, mantener.
 * @complexity O(n) en las series de las últimas sesiones
 */
export function suggestNextTarget(
  config: RoutineExerciseConfig,
  history: SessionResult[],
  ladder: WeightLadder,
  context: TargetContext,
): Target {
  const { min, max } = config.repRange;
  const latest = history[0];
  if (latest === undefined || latest.sets.length === 0) {
    return { reason: "FIRST_TIME", sets: build(Array(config.sets).fill(null), Array(config.sets).fill(min)) };
  }

  const counted = countable(history);
  const last = counted[0]!;
  const lastWork = workWeight(last);

  if (daysBetween(latest.localDate, context.today) >= RETURN_BREAK_DAYS) {
    // Es el único caso en que el motor baja; en asistidos, "más fácil" es más asistencia.
    const top =
      config.loadDirection === "ASSISTED"
        ? (nextLadderStep(ladder, lastWork) ?? lastWork)
        : roundDownToLadder(ladder, lastWork * RETURN_LOAD_FACTOR);
    return {
      reason: "RETURN_AFTER_BREAK",
      sets: build(setWeights(config, ladder, last, config.sets, top), Array(config.sets).fill(min)),
    };
  }

  if (context.isDeload) {
    const count = Math.ceil(config.sets / 2);
    return {
      reason: "DELOAD",
      sets: build(setWeights(config, ladder, last, count), Array(count).fill(min)),
    };
  }

  const bodyweightOrTimed = (config.equipmentType === "BODYWEIGHT" && lastWork === 0) || config.measure === "SECONDS";
  if (bodyweightOrTimed) {
    const weightList = setWeights(config, ladder, last, config.sets);
    if (allAtCeiling(config, last)) {
      return { reason: "ADD_LOAD", sets: build(weightList, Array(config.sets).fill(max)) };
    }
    return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };
  }

  if (readyToIncrease(config, last)) {
    const next =
      config.loadDirection === "ASSISTED" ? previousLadderStep(ladder, lastWork) : nextLadderStep(ladder, lastWork);
    if (next !== null) {
      return {
        reason: "INCREASE",
        sets: build(setWeights(config, ladder, last, config.sets, next), Array(config.sets).fill(min)),
      };
    }
  }

  const weightList = setWeights(config, ladder, last, config.sets);
  if (detectStall(config, history)) {
    return { reason: "STALL", sets: build(weightList, sameGoals(config, last)) };
  }
  return { reason: "HOLD", sets: build(weightList, stepGoals(config, last)) };
}
