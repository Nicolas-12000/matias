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
export type SessionResult = { localDate: string; sets: SetEntry[]; excluded?: boolean };

/** `steps` ordenados de menor a mayor y sin duplicados. */
export type WeightLadder = { steps: number[]; increment: number | null };

export type WarmupScheme = "FULL" | "SHORT" | "NONE";
export type WarmupSet = { weight: number; reps: number };

export type BodyPhase = "CUT" | "MAINTAIN" | "BULK";

export type TargetContext = {
  /** LocalDate del usuario. */
  today: string;
  phase: BodyPhase | null;
  isDeload: boolean;
  /** Se está cerrando el ejercicio: solo entonces se avisa de series que faltaron. */
  closing?: boolean;
};

export type SetTarget = { weight: number | null; repGoal: number };

export type TargetReason =
  | "FIRST_TIME"
  | "RETURN_AFTER_BREAK"
  | "DELOAD"
  | "HOLD"
  | "INCREASE"
  | "STALL"
  | "ADD_LOAD";

/** `sets.length` es `config.sets`, salvo en DELOAD (la mitad, hacia arriba). */
export type Target = { sets: SetTarget[]; reason: TargetReason };

export type AlertCode =
  | "BELOW_RANGE"
  | "MISSING_SETS"
  | "READY_TO_INCREASE"
  | "READY_TO_ADD_LOAD"
  | "STALL"
  | "STRENGTH_HELD"
  | "FAST_LOSS_WITH_STRENGTH_DROP"
  | "RETURNING_AFTER_BREAK";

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
