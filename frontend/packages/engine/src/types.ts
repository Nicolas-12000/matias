// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

export type EquipmentType = "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "BODYWEIGHT" | "OTHER";
export type SetScheme = "STRAIGHT" | "TOP_SET_BACKOFF";
export type RepRange = { min: number; max: number };

export type RoutineExerciseConfig = {
  exerciseId: string;
  sets: number;
  repRange: RepRange;
  setScheme: SetScheme;
  /** Solo TOP_SET_BACKOFF; por defecto 10. */
  backoffPercent: number;
  warmupEnabled: boolean;
  /** Aproximaciones elegidas por la persona (0 a 4); sin valor, las decide la app. */
  warmupSets?: number | null;
  equipmentType: EquipmentType;
  /** Con SECONDS, repRange y reps se leen como segundos. */
  measure: "REPS" | "SECONDS";
  loadDirection: "ADDED" | "ASSISTED";
  laterality: "BILATERAL" | "UNILATERAL";
  bodyweightFactor: number | null;
};

/** `reps` guarda segundos cuando measure es SECONDS. En UNILATERAL hay una entrada por lado. */
export type SetEntry = { setNumber: number; weight: number; reps: number; side?: "LEFT" | "RIGHT" };

/** Sesiones previas, la más reciente primero. */
/** `excluded`: sesión de descarga o de vuelta de pausa, no cuenta para subidas ni estancamientos. */
export type SessionResult = {
  localDate: string;
  sets: SetEntry[];
  excluded?: boolean;
  /** La sesión se cerró incompleta por cansancio. */
  declaredFatigue?: boolean;
  /** Se entrenó con el chequeo "Cansado": cuenta como evidencia a favor, no en contra (REQ-ENG-9). */
  tired?: boolean;
  /** De antes de acostumbrarse a la rutina: no cuenta para un estancamiento (REQ-ROUTINE-12). */
  adapting?: boolean;
};

/** `steps` ordenados de menor a mayor y sin duplicados. */
export type WeightLadder = { steps: number[]; increment: number | null };

export type WarmupScheme = ReadonlyArray<{ readonly percent: number; readonly reps: number }>;
export type WarmupSet = { weight: number; reps: number };

export type BodyPhase = "CUT" | "MAINTAIN" | "BULK";

/** Banda de edad (REQ-AGE): los parámetros de cada una están en `PARAMS_BY_AGE_BAND`. */
export type AgeBand = "UNDER_18" | "UNDER_40" | "UNDER_40_ADVANCED" | "FROM_40" | "FROM_60" | "FROM_70";

/** Chequeo opcional de un toque antes de entrenar (REQ-ENG-9). */
export type Fatigue = "GOOD" | "NORMAL" | "TIRED";

/** Último peso de trabajo de una máquina en otro gimnasio (solo MACHINE y CABLE). */
export type GymReference = { lastWorkWeight: number; unit: WeightUnit | "MACHINE_UNITS"; gymName: string };

export type TargetContext = {
  /** LocalDate del usuario. */
  today: string;
  phase: BodyPhase | null;
  isDeload: boolean;
  ageBand?: AgeBand;
  /** La rutina ya lleva tiempo: un estancamiento pide variar antes que reiniciar (REQ-ROUTINE-13). */
  longRoutine?: boolean;
  /** Con TIRED no se sugiere subir ese día. */
  fatigue?: Fatigue;
  /** Se está cerrando el ejercicio: solo entonces se avisa de series que faltaron. */
  closing?: boolean;
  /** Historial del ejercicio en otros contextos: la primera sugerencia del contexto nuevo sale de aquí. */
  fallbackHistory?: SessionResult[];
  gymReference?: GymReference | null;
  /** Peso corporal en la unidad del ejercicio; cuenta donde también se mueve el cuerpo (REQ-GYM-16). */
  bodyWeight?: number | null;
};

export type SetTarget = { weight: number | null; repGoal: number };

export type TargetReason =
  | "FIRST_TIME"
  | "CALIBRATING"
  | "NEW_CONTEXT"
  | "NEW_GYM_REFERENCE"
  | "RETURN_AFTER_BREAK"
  | "DELOAD"
  | "HOLD"
  | "INCREASE"
  | "STAGED_INCREASE"
  | "FAILED_JUMP"
  | "STALL"
  | "RESET"
  | "ADD_LOAD";

/** `sets.length` es `config.sets`, salvo en DELOAD (la mitad, hacia arriba). */
export type Target = { sets: SetTarget[]; reason: TargetReason; offer?: TargetOffer };

/**
 * Propuesta que la persona acepta con un toque. Fuera de la vuelta de pausa, la calibración y la
 * descarga que la persona activó, el motor nunca baja un peso por su cuenta: la bajada va aquí y
 * no en `sets`, que conserva el peso.
 */
export type TargetOffer =
  | { kind: "RESET"; sets: SetTarget[]; because: "STALL" | "WORSENING" }
  | { kind: "FAILED_JUMP"; sets: SetTarget[] }
  | { kind: "CHANGE_STIMULUS" };

export type AlertCode =
  | "BELOW_RANGE"
  | "ABOVE_RANGE"
  | "MISSING_SETS"
  | "READY_TO_INCREASE"
  | "READY_TO_ADD_LOAD"
  | "STALL"
  | "STRENGTH_HELD"
  | "FAST_LOSS_WITH_STRENGTH_DROP"
  | "RETURNING_AFTER_BREAK"
  | "FAILED_JUMP"
  | "WORSENING"
  | "RESET_SUGGESTED"
  | "CHANGE_RANGE_OR_VARIANT"
  | "HOLD_TODAY"
  | "DELOAD_SUGGESTED";

export type Alert = { code: AlertCode; exerciseId: string; params: Record<string, number | string> };

export type Muscle =
  | "CHEST"
  | "BACK"
  | "SHOULDERS"
  | "BICEPS"
  | "TRICEPS"
  | "FOREARMS"
  | "QUADS"
  | "HAMSTRINGS"
  | "GLUTES"
  | "CALVES"
  | "ABS";

export type MuscleRole = "PRIMARY" | "SECONDARY";

/** Ritmo del peso corporal. Los campos son null cuando faltan registros (menos de 7 en 14 días). */
export type BodyWeightTrend = {
  /** Promedio móvil de 7 días a `today`. */
  averageKg: number | null;
  weeklyChangeKg: number | null;
  /** Cambio semanal en % del peso; negativo = baja. */
  weeklyChangePercent: number | null;
  /** El mismo ritmo, una semana antes. */
  previousWeeklyChangePercent: number | null;
  projectedGoalDate: string | null;
};

export type WeekAdherence = { done: number; planned: number; met: boolean };
/** Una pausa: dos fechas, ambas incluidas. */
export type PauseSpan = { startsOn: string; endsOn: string };
export type PausedWeek = {
  /** Con la meta ya ajustada; 0 si todos los entrenos están en pausa. */
  week: WeekAdherence;
  /** Alguna pausa toca la semana, aunque sea en un día de descanso: sin cumplir, se congela. */
  paused: boolean;
  /** Los días de entreno en pausa (lunes = 1). */
  pausedDays: number[];
  /** Cuántos entrenos del plan dejó de pedir la semana. */
  excused: number;
};

export type WeightUnit = "KG" | "LB";

/** Equipo de un gimnasio (AGENTS §6, «Perfil de equipo»); los pesos viven en la unidad del perfil. */
export type EquipmentProfile =
  | { equipment: "BARBELL"; unit: WeightUnit; barWeight: number; plates: number[] }
  | { equipment: "DUMBBELL"; unit: WeightUnit; rack: number[] }
  | { equipment: "MACHINE" | "CABLE"; unit: WeightUnit | "MACHINE_UNITS" }
  | { equipment: "BODYWEIGHT"; unit: WeightUnit; addedLoads: number[] };
