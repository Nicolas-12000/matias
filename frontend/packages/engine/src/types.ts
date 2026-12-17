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
export type SessionResult = { localDate: string; sets: SetEntry[] };

/** `steps` ordenados de menor a mayor y sin duplicados. */
export type WeightLadder = { steps: number[]; increment: number | null };

export type WarmupScheme = "FULL" | "SHORT" | "NONE";
export type WarmupSet = { weight: number; reps: number };
