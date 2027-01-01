// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { addDays, daysBetween, orderedResults } from "./session";
import { ADVANCED_MONTHS, BEGINNER_MONTHS,
  ALLOMETRIC_EXPONENT,
  BODY_AVERAGE_DAYS,
  BODY_TREND_MIN_ENTRIES,
  BODY_TREND_MIN_SPAN_DAYS,
  BODY_TREND_WINDOW_DAYS,
  FAST_LOSS_WEEKLY_PERCENT,
  PRIMARY_SET_WEIGHT,
  SECONDARY_SET_WEIGHT,
  STRENGTH_DROP_PERCENT,
  STRENGTH_STEADY_PERCENT,
  EXPECTED_TOLERANCE_PERCENT,
  EXPECTED_REVIEW_DAYS,
  ABOVE_WEEKS,
  ADVANCED_BULK_WEEKLY_PERCENT,
  SEX_WEEKLY_KG,
  PACE_MIN_ENTRIES,
  PACE_MIN_SPAN_DAYS,
  PACE_PROJECTION_WEEKS,
  PACE_WINDOW_DAYS,
  PHASE_WEEKLY_PERCENT,
} from "./thresholds";
import type {
  Alert,
  BodyPhase,
  BodyWeightTrend,
  Muscle,
  MuscleRole,
  RoutineExerciseConfig,
  SessionResult,
  PausedWeek,
  PauseSpan,
  WeekAdherence,
} from "./types";
import { estimateOneRepMax } from "./warmup";

/** Qué se anota como peso: la carga, el lastre (con el cuerpo sumado o no) o la ayuda de la máquina (REQ-BODYLOAD-1). */
export type LoadKind = "NORMAL" | "BODY_PLUS_ADDED" | "ADDED_ONLY" | "ASSISTANCE";

/** @complexity O(1) */
export function loadKind(config: Pick<RoutineExerciseConfig, "loadDirection" | "equipmentType" | "bodyweightFactor">): LoadKind {
  if (config.loadDirection === "ASSISTED") return "ASSISTANCE";
  if (config.bodyweightFactor !== null) return "BODY_PLUS_ADDED";
  return config.equipmentType === "BODYWEIGHT" ? "ADDED_ONLY" : "NORMAL";
}

const round = (value: number, digits: number): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * Lo que realmente se mueve. Con `bodyweightFactor`, suma (o resta, en asistidos) el peso registrado
 * a la fracción del peso corporal. Es null si hace falta el peso corporal y no se tiene.
 * @complexity O(1)
 */
export function effectiveLoad(
  config: RoutineExerciseConfig,
  weight: number,
  bodyWeightKg: number | null,
): number | null {
  if (config.bodyweightFactor === null) return weight;
  if (bodyWeightKg === null) return null;
  const moved = bodyWeightKg * config.bodyweightFactor;
  return config.loadDirection === "ASSISTED" ? moved - weight : moved + weight;
}

/**
 * El peso corporal que se tenía en una fecha (REQ-WEIGH-1): el promedio de 7 días que termina en el último
 * registro hasta ese día, o el primer registro posterior si no hay ninguno antes. Null si nunca se registró.
 * @complexity O(log n) por fecha, después de ordenar una vez
 */
export function bodyWeightLookup(entries: BodyEntry[]): (date: string) => number | null {
  const sorted = [...entries].sort((a, b) => (a.localDate < b.localDate ? -1 : 1));
  return (date) => {
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (sorted[middle]!.localDate <= date) low = middle + 1;
      else high = middle;
    }
    const last = sorted[low - 1];
    if (!last) return sorted[0]?.weightKg ?? null;
    // Hay un registro por día, así que la semana cabe en los últimos siete.
    return averageAt(sorted.slice(Math.max(0, low - BODY_AVERAGE_DAYS), low), last.localDate);
  };
}

/** 1RM estimado ÷ peso corporal promedio de 7 días. Solo se compara un ejercicio consigo mismo. */
export function relativeStrength(oneRepMax: number, bodyWeightAvgKg: number): number {
  return round(oneRepMax / bodyWeightAvgKg, 2);
}

/** 1RM ÷ peso^exponente. Con exponente 1 es igual a la fuerza relativa simple. */
export function relativeStrengthAdjusted(oneRepMax: number, bodyWeightAvgKg: number, exponent: number): number {
  return oneRepMax / bodyWeightAvgKg ** exponent;
}

/** Los tres números de fuerza: absoluta, relativa simple y relativa ajustada (REQ-ENG-1). */
export type StrengthNumbers = { absolute: number; simple: number; adjusted: number };

export function strengthNumbers(oneRepMax: number, bodyWeightKg: number): StrengthNumbers {
  return {
    absolute: oneRepMax,
    simple: oneRepMax / bodyWeightKg,
    adjusted: relativeStrengthAdjusted(oneRepMax, bodyWeightKg, ALLOMETRIC_EXPONENT),
  };
}

export type StrengthVerdict = "IMPROVING" | "HELD" | "DECLINING" | "WEIGHT_UP_STRENGTH_FLAT";

const percentChange = (from: number, to: number): number => (to / from - 1) * 100;

/**
 * Veredicto por fase: en definición mira la fuerza ajustada; en volumen avisa si sube el peso y no
 * la fuerza absoluta; en mantenimiento o sin fase mira la absoluta.
 */
export function strengthVerdict(phase: BodyPhase | null, before: StrengthNumbers, after: StrengthNumbers): StrengthVerdict {
  const metric = phase === "CUT" ? "adjusted" : "absolute";
  const change = percentChange(before[metric], after[metric]);
  if (phase === "BULK") {
    const weightRose = after.absolute / after.simple > before.absolute / before.simple;
    if (weightRose && change <= STRENGTH_STEADY_PERCENT) return "WEIGHT_UP_STRENGTH_FLAT";
  }
  if (change > STRENGTH_STEADY_PERCENT) return "IMPROVING";
  return change < -STRENGTH_STEADY_PERCENT ? "DECLINING" : "HELD";
}

function bestOneRepMax(session: SessionResult): number {
  return Math.max(0, ...orderedResults(session).map((r) => estimateOneRepMax(r.weight, r.reps)));
}

/**
 * % de cambio del mejor 1RM estimado entre la primera y la última sesión desde `since`. Es null con
 * menos de dos sesiones en esa ventana y en asistidos, donde el peso registrado es la ayuda.
 * @complexity O(n) en las series de las sesiones de la ventana
 */
export function strengthChangeSince(
  history: SessionResult[],
  config: RoutineExerciseConfig,
  since: string,
): number | null {
  if (config.loadDirection === "ASSISTED") return null;
  const inWindow = history.filter((s) => !s.excluded && s.localDate >= since);
  if (inWindow.length < 2) return null;
  const newest = inWindow.reduce((a, b) => (b.localDate > a.localDate ? b : a), inWindow[0]!);
  const oldest = inWindow.reduce((a, b) => (b.localDate < a.localDate ? b : a), inWindow[0]!);
  const base = bestOneRepMax(oldest);
  return base === 0 ? null : round(percentChange(base, bestOneRepMax(newest)), 1);
}

type BodyEntry = { localDate: string; weightKg: number };

function averageAt(entries: BodyEntry[], date: string): number | null {
  const from = addDays(date, -(BODY_AVERAGE_DAYS - 1));
  const window = entries.filter((e) => e.localDate >= from && e.localDate <= date);
  return window.length === 0 ? null : window.reduce((sum, e) => sum + e.weightKg, 0) / window.length;
}

/** Cambio semanal en kg y en % según la recta que mejor ajusta los pesajes recientes; null si faltan. */
function weeklyChange(entries: BodyEntry[], date: string): { kg: number; percent: number; at: number } | null {
  const from = addDays(date, -(BODY_TREND_WINDOW_DAYS - 1));
  // Días relativos a `date`: el valor de la recta en 0 es el de ese día.
  const points = entries
    .filter((e) => e.localDate >= from && e.localDate <= date)
    .map((e) => ({ x: daysBetween(date, e.localDate), y: e.weightKg }));
  const xs = points.map((p) => p.x);
  if (points.length < BODY_TREND_MIN_ENTRIES || Math.max(...xs) - Math.min(...xs) < BODY_TREND_MIN_SPAN_DAYS) return null;
  const meanX = xs.reduce((a, b) => a + b, 0) / points.length;
  const meanY = points.reduce((a, p) => a + p.y, 0) / points.length;
  const slope = points.reduce((a, p) => a + (p.x - meanX) * (p.y - meanY), 0) / points.reduce((a, p) => a + (p.x - meanX) ** 2, 0);
  const at = meanY - slope * meanX;
  const kg = slope * BODY_AVERAGE_DAYS;
  return { kg, percent: (kg / (at - kg)) * 100, at };
}

/**
 * Promedio móvil de 7 días y ritmo semanal. El ritmo sirve con un solo pesaje por semana: pide 3 en
 * al menos 14 días de las últimas 6 semanas.
 * @complexity O(n) en los registros de peso corporal
 */
export function bodyWeightTrend(entries: BodyEntry[], goalKg: number | null, today: string): BodyWeightTrend {
  const averageKg = averageAt(entries, today);
  const current = weeklyChange(entries, today);
  const previous = weeklyChange(entries, addDays(today, -BODY_AVERAGE_DAYS));
  let projectedGoalDate: string | null = null;
  // Redondeado: un ritmo de gramos no lleva a ninguna parte.
  if (goalKg !== null && current !== null && round(current.kg, 2) !== 0) {
    const remaining = goalKg - (averageKg ?? current.at);
    if (Math.sign(remaining) === Math.sign(current.kg)) {
      projectedGoalDate = addDays(today, Math.ceil((remaining / current.kg) * 7));
    }
  }
  return {
    averageKg: averageKg === null ? null : round(averageKg, 2),
    weeklyChangeKg: current === null ? null : round(current.kg, 2),
    weeklyChangePercent: current === null ? null : round(current.percent, 2),
    previousWeeklyChangePercent: previous === null ? null : round(previous.percent, 2),
    projectedGoalDate,
  };
}

/**
 * Avisos por fase. En definición, si el peso baja más rápido que `FAST_LOSS_WEEKLY_PERCENT` dos
 * semanas seguidas y la fuerza cae (mediana), avisa para revisar el ritmo. Es información, no una
 * prescripción.
 */
export function evaluateBodyPhase(phase: BodyPhase, trend: BodyWeightTrend, strengthChanges: number[]): Alert[] {
  if (phase !== "CUT") return [];
  const { weeklyChangePercent: now, previousWeeklyChangePercent: before } = trend;
  if (now === null || before === null) return [];
  const fast = now < -FAST_LOSS_WEEKLY_PERCENT && before < -FAST_LOSS_WEEKLY_PERCENT;
  const drop = median(strengthChanges);
  if (!fast || drop === null || drop >= -STRENGTH_DROP_PERCENT) return [];
  return [
    {
      code: "FAST_LOSS_WITH_STRENGTH_DROP",
      exerciseId: "",
      params: { weeklyPercent: round(now, 1), strengthDropPercent: round(drop, 1) },
    },
  ];
}

/** Una semana se cumple con tantos días entrenados como días planificados, sin importar cuáles. */
export function computeWeeklyAdherence(plannedWorkoutDays: number, sessionDates: string[], weekStart: string): WeekAdherence {
  const days = new Set(
    sessionDates.filter((d) => daysBetween(weekStart, d) >= 0 && daysBetween(weekStart, d) <= 6),
  );
  return { done: days.size, planned: plannedWorkoutDays, met: plannedWorkoutDays > 0 && days.size >= plannedWorkoutDays };
}

export const isPausedOn = (pauses: PauseSpan[], date: string): boolean => pauses.some((p) => p.startsOn <= date && date <= p.endsOn);

/**
 * La semana con sus pausas (REQ-PROGRESS-6): los días de entreno en pausa salen de la meta, una vez cada uno.
 * Sin pausas da lo mismo que `computeWeeklyAdherence`.
 * @complexity O(s + p) con s sesiones y p pausas
 */
export function computeWeekWithPauses({ workoutDays, sessionDates, pauses, weekStart }: {
  workoutDays: number[]; sessionDates: string[]; pauses: PauseSpan[]; weekStart: string;
}): PausedWeek {
  const weekEnd = addDays(weekStart, 6);
  const pausedDays = workoutDays.filter((day) => isPausedOn(pauses, addDays(weekStart, day - 1)));
  const goal = workoutDays.length - pausedDays.length;
  const week = computeWeeklyAdherence(goal, sessionDates, weekStart);
  // Quien entrena más que la meta ajustada ve «5 de 5» y no «5 de 4».
  const planned = goal === 0 ? 0 : Math.min(workoutDays.length, Math.max(goal, week.done));
  return {
    week: { ...week, planned }, pausedDays, excused: workoutDays.length - planned,
    paused: pauses.some((p) => p.startsOn <= weekEnd && p.endsOn >= weekStart),
  };
}

/**
 * Semanas cumplidas seguidas hasta la última semana completa. Una semana con pausa suma si se cumplió y,
 * si no, ni suma ni rompe. La semana en curso no cuenta hasta que termina.
 */
export function computeStreak(
  weeks: Array<{ weekStart: string; met: boolean; paused: boolean }>,
  currentWeekStart: string,
): number {
  const past = weeks.filter((w) => w.weekStart < currentWeekStart).sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1));
  let streak = 0;
  for (const week of past) {
    if (week.met) streak += 1;
    else if (!week.paused) break;
  }
  return streak;
}

/** La racha más larga de la historia, con las mismas reglas. Recibe las semanas ya terminadas, en orden. */
export function computeLongestStreak(weeks: Array<{ met: boolean; paused: boolean }>): number {
  let run = 0;
  let longest = 0;
  for (const { met, paused } of weeks) {
    if (paused && !met) continue;
    run = met ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

/** Cada serie suma 1 al músculo primario y 0,5 al secundario. */
export function weeklyEffectiveSets(
  entries: Array<{ exerciseId: string }>,
  muscles: Map<string, Array<{ muscle: Muscle; role: MuscleRole }>>,
): Map<Muscle, number> {
  const totals = new Map<Muscle, number>();
  for (const entry of entries) {
    for (const { muscle, role } of muscles.get(entry.exerciseId) ?? []) {
      totals.set(muscle, (totals.get(muscle) ?? 0) + (role === "PRIMARY" ? PRIMARY_SET_WEIGHT : SECONDARY_SET_WEIGHT));
    }
  }
  return totals;
}

/**
 * Cambio mediano, en %, de varios ejercicios semana a semana contra su primera semana. Cada fila es un
 * ejercicio y `null` es una semana sin hacerlo. Uno recién agregado no cuenta hasta su segunda semana:
 * su 0 % solo diría que es nuevo. `null` mientras no haya ningún dato.
 * @complexity O(w · e log e) con w semanas y e ejercicios
 */
export function medianChangeByWeek(rows: Array<Array<number | null>>): Array<number | null> {
  const seen = rows.map(() => ({ base: null as number | null, change: null as number | null }));
  return Array.from({ length: rows[0]?.length ?? 0 }, (_, week) => {
    rows.forEach((row, i) => {
      const value = row[week];
      const state = seen[i]!;
      if (value === null || value === undefined || value <= 0) return;
      if (state.base === null) state.base = value;
      else state.change = (value / state.base - 1) * 100;
    });
    const changes = seen.flatMap(({ change }) => (change === null ? [] : [change]));
    if (changes.length > 0) return median(changes);
    return seen.some(({ base }) => base !== null) ? 0 : null;
  });
}

/** Mediana del % de cambio del 1RM de los ejercicios cuyo músculo primario es ese. Nunca suma kg. */
export function muscleProgress(
  perExerciseOneRepMaxChange: Map<string, number>,
  muscles: Map<string, Muscle>,
): Map<Muscle, number> {
  const byMuscle = new Map<Muscle, number[]>();
  for (const [exerciseId, change] of perExerciseOneRepMaxChange) {
    const muscle = muscles.get(exerciseId);
    if (muscle !== undefined) byMuscle.set(muscle, [...(byMuscle.get(muscle) ?? []), change]);
  }
  const result = new Map<Muscle, number>();
  for (const [muscle, changes] of byMuscle) result.set(muscle, median(changes)!);
  return result;
}

export type TrainingLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

/** Nivel según desde cuándo entrena (`YYYY-MM`). Cortes de la app: ningún estudio los da en meses (REQ-SETTINGS-3). */
export function levelFromTraining(since: string, today: string): TrainingLevel {
  const [year, month] = since.split("-").map(Number) as [number, number];
  const months = (Number(today.slice(0, 4)) - year) * 12 + Number(today.slice(5, 7)) - month;
  return months < BEGINNER_MONTHS ? "BEGINNER" : months < ADVANCED_MONTHS ? "INTERMEDIATE" : "ADVANCED";
}

export type Sex = "MALE" | "FEMALE";
/** Kilos por semana. `null`: el rango general, en % del peso. */
export type WeeklyKg = { cut: number | null; maintain: number | null; bulk: { from: number; to: number } | null };
export type PacePreferences = { level: TrainingLevel; sex: Sex | null; own: WeeklyKg };
export const GENERAL_WEEKLY_KG: WeeklyKg = { cut: null, maintain: null, bulk: null };
export const DEFAULT_PACE: PacePreferences = { level: "INTERMEDIATE", sex: null, own: GENERAL_WEEKLY_KG };

/** Lo que la persona escribió; si no, el nivel avanzado en volumen; si no, los valores por defecto (REQ-WEIGH-10). */
export function weeklyAim({ level, sex, own }: PacePreferences): WeeklyKg {
  const suggested = sex ? SEX_WEEKLY_KG[sex] : GENERAL_WEEKLY_KG;
  return { cut: own.cut ?? suggested.cut, maintain: own.maintain ?? suggested.maintain, bulk: own.bulk ?? (level === "ADVANCED" ? null : suggested.bulk) };
}

/** Rango semanal de la fase en % de `bodyKg`; `aim` es a dónde se apunta dentro de él. */
export function weeklyRange(phase: BodyPhase, prefs: PacePreferences, bodyKg: number): { from: number; to: number; aim: number } {
  const kg = weeklyAim(prefs);
  // Redondeado igual que el ritmo: un borde exacto no puede caer fuera por la coma flotante.
  const percent = (value: number) => round((value / bodyKg) * 100, 3);
  const general = phase === "BULK" && prefs.level === "ADVANCED" ? ADVANCED_BULK_WEEKLY_PERCENT : PHASE_WEEKLY_PERCENT[phase];
  const middle = { ...general, aim: (general.from + general.to) / 2 };
  if (phase === "BULK") return kg.bulk ? { from: percent(kg.bulk.from), to: percent(kg.bulk.to), aim: percent((kg.bulk.from + kg.bulk.to) / 2) } : middle;
  if (phase === "MAINTAIN") return kg.maintain === null ? middle : { from: -percent(kg.maintain), to: percent(kg.maintain), aim: 0 };
  if (kg.cut === null) return middle;
  // Apuntar más lento ensancha el rango; más rápido que su borde, nunca.
  const aim = Math.max(general.from, -percent(kg.cut));
  return { from: general.from, to: Math.max(general.to, aim), aim };
}

export type PaceState = "IN_RANGE" | "BELOW" | "WATCHING" | "ABOVE" | "LOSING" | "SLOW" | "FAST" | "GAINING";
export type WeightPace =
  | { state: "INSUFFICIENT" }
  | { state: PaceState; averageKg: number; rateKg: number; ratePercent: number; projection: { minKg: number; maxKg: number } };

const spanDays = (entries: BodyEntry[]) => (entries.length < 2 ? 0 : daysBetween(entries[0]!.localDate, entries.at(-1)!.localDate));

/**
 * Regresión lineal de Theil-Sen: la mediana de las pendientes entre cada par de pesajes, en kg por día.
 * Así un pesaje atípico no mueve el ritmo. @complexity O(n² log n) con n ≤ PACE_WINDOW_DAYS + 1
 */
function robustSlope(entries: BodyEntry[]): number {
  const slopes = entries.flatMap((a, i) => entries.slice(i + 1).map((b) => (b.weightKg - a.weightKg) / daysBetween(a.localDate, b.localDate)));
  return median(slopes)!;
}

function paceState(phase: BodyPhase, percent: number, { from, to }: { from: number; to: number }): PaceState {
  if (phase === "CUT") return percent > 0 ? "GAINING" : percent > to ? "SLOW" : percent < from ? "FAST" : "IN_RANGE";
  if (phase === "MAINTAIN") return percent > to ? "GAINING" : percent < from ? "LOSING" : "IN_RANGE";
  return percent < 0 ? "LOSING" : percent < from ? "BELOW" : percent > to ? "ABOVE" : "IN_RANGE";
}

/** ¿El ritmo pasó de `kgPerWeek` en cada una de las últimas revisiones semanales? Cada una pide al menos una semana de datos. */
const steadilyAbove = (entries: BodyEntry[], today: string, kgPerWeek: number): boolean =>
  Array.from({ length: ABOVE_WEEKS }, (_, week) => addDays(today, -7 * week)).every((date) => {
    const from = addDays(date, -PACE_WINDOW_DAYS);
    const window = entries.filter((e) => e.localDate >= from && e.localDate <= date);
    return spanDays(window) >= 7 && robustSlope(window) * 7 > kgPerWeek;
  });

/**
 * Ritmo del peso desde que empezó la fase frente a su rango, y a dónde llevaría ese rango en 4 semanas
 * (REQ-WEIGH-8). Solo mira pesajes de la fase: al cambiarla, vuelve a empezar.
 * @complexity O(n) en los pesajes, más la pendiente de la ventana
 */
export function phaseWeightPace(entries: BodyEntry[], phase: BodyPhase, startedOn: string, prefs: PacePreferences, today: string): WeightPace {
  const own = entries.filter((e) => e.localDate >= startedOn && e.localDate <= today).sort((a, b) => (a.localDate < b.localDate ? -1 : 1));
  const from = addDays(today, -PACE_WINDOW_DAYS);
  const window = own.filter((e) => e.localDate >= from);
  if (own.length < PACE_MIN_ENTRIES || spanDays(window) < PACE_MIN_SPAN_DAYS) return { state: "INSUFFICIENT" };
  const averageKg = averageAt(own, own.at(-1)!.localDate)!;
  const rateKg = robustSlope(window) * 7;
  const ratePercent = (rateKg / averageKg) * 100;
  const range = weeklyRange(phase, prefs, averageKg);
  // Redondeado: un borde exacto del rango no puede caer fuera por la coma flotante.
  const state = paceState(phase, round(ratePercent, 3), range);
  const ahead = (percent: number) => round(averageKg * (1 + (percent / 100) * PACE_PROJECTION_WEEKS), 1);
  return {
    state: state === "ABOVE" && !steadilyAbove(own, today, (range.to * averageKg) / 100) ? "WATCHING" : state,
    averageKg: round(averageKg, 1),
    rateKg: round(rateKg, 2),
    ratePercent: round(ratePercent, 2),
    projection: { minKg: ahead(range.from), maxKg: ahead(range.to) },
  };
}

export type ExpectedWeight = { kg: number; minKg: number; maxKg: number };

/**
 * Peso que cabría esperar en `date` si la fase va como se recomienda, con su franja. Con meta, ninguno
 * de los tres la sobrepasa. @complexity O(1)
 */
export function expectedBodyWeight(start: { date: string; kg: number }, phase: BodyPhase, date: string, goalKg: number | null, prefs: PacePreferences = DEFAULT_PACE): ExpectedWeight {
  const weeks = Math.max(0, daysBetween(start.date, date)) / 7;
  const { from, to, aim } = weeklyRange(phase, prefs, start.kg);
  const at = (percent: number) => {
    const kg = start.kg * (1 + (percent / 100) * weeks);
    if (goalKg !== null && phase === "CUT") return Math.max(kg, Math.min(goalKg, start.kg));
    if (goalKg !== null && phase === "BULK") return Math.min(kg, Math.max(goalKg, start.kg));
    return kg;
  };
  const margin = (start.kg * EXPECTED_TOLERANCE_PERCENT) / 100;
  return { kg: round(at(aim), 1), minKg: round(at(from) - margin, 1), maxKg: round(at(to) + margin, 1) };
}

export type ReviewedWeight = ExpectedWeight & { since: string };

/**
 * Lo esperado en `date` partiendo de la última revisión: cada `EXPECTED_REVIEW_DAYS` desde que empezó la
 * fase se vuelve a partir del promedio real de ese momento. Una revisión solo mira pesajes hasta su fecha,
 * así que lo esperado en el pasado no cambia al pesarse de nuevo. Las revisiones posteriores a `today` no
 * existen todavía. @complexity O(r · n) con r revisiones y n pesajes
 */
export function reviewedExpectedWeight(
  entries: BodyEntry[], startedOn: string, phase: BodyPhase, date: string, today: string, goalKg: number | null, prefs: PacePreferences = DEFAULT_PACE,
): ReviewedWeight | null {
  const first = entries.filter((e) => e.localDate >= startedOn).sort((a, b) => (a.localDate < b.localDate ? -1 : 1))[0];
  const initial = averageAt(entries, startedOn);
  let anchor = initial !== null ? { date: startedOn, kg: initial } : first && { date: first.localDate, kg: first.weightKg };
  if (!anchor) return null;
  const last = date < today ? date : today;
  for (let at = addDays(startedOn, EXPECTED_REVIEW_DAYS); at <= last; at = addDays(at, EXPECTED_REVIEW_DAYS)) {
    if (at <= anchor.date) continue;
    anchor = { date: at, kg: averageAt(entries, at) ?? expectedBodyWeight(anchor, phase, at, goalKg, prefs).kg };
  }
  return { ...expectedBodyWeight(anchor, phase, date, goalKg, prefs), since: anchor.date };
}
