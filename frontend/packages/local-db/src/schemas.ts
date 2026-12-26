// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import { z } from "zod";

// Cada esquema está anotado con el tipo generado del contrato: si el contrato cambia y el esquema
// no, `tsc` falla. Así los esquemas escritos a mano no pueden desalinearse en silencio.
const uuid = z.uuid();
const date = z.iso.date();
const instant = z.iso.datetime({ offset: true });
const nullable = <T extends z.ZodType>(schema: T) => schema.nullable();

const month = z.string().regex(/^\d{4}-\d{2}$/);
const routineData: z.ZodType<Schemas["SyncDataRoutine"]> = z.object({
  name: z.string().max(200),
  visibility: z.enum(["PRIVATE", "PUBLIC"]),
  copiedFromId: nullable(uuid),
  isActive: z.boolean(),
  // Lo guardado antes de que existiera el campo no lo trae.
  startedOn: nullable(month).default(null),
});

const routineDayData: z.ZodType<Schemas["SyncDataRoutineDay"]> = z.object({
  routineId: uuid,
  dayOfWeek: z.number().int().min(1).max(7),
  kind: z.enum(["WORKOUT", "REST"]),
  title: nullable(z.string().max(200)),
});

const routineExerciseData: z.ZodType<Schemas["SyncDataRoutineExercise"]> = z.object({
  routineDayId: uuid,
  exerciseId: uuid,
  position: z.number().int().min(0),
  sets: z.number().int().min(1).max(10),
  repMin: z.number().int().min(1),
  repMax: z.number().int().min(1),
  setScheme: z.enum(["STRAIGHT", "TOP_SET_BACKOFF"]),
  backoffPercent: z.number().int().min(5).max(30),
  warmupEnabled: z.boolean(),
  warmupSets: z.number().int().min(0).max(4).nullable().optional(),
  note: z.string().max(200).nullable().optional(),
  restSeconds: z.number().int().min(0).max(600).nullable().optional(),
});

const muscleEntry = z.object({
  muscle: z.enum([
    "CHEST", "BACK", "SHOULDERS", "BICEPS", "TRICEPS", "FOREARMS",
    "QUADS", "HAMSTRINGS", "GLUTES", "CALVES", "ABS",
  ]),
  role: z.enum(["PRIMARY", "SECONDARY"]),
});

const exerciseData: z.ZodType<Schemas["SyncDataExercise"]> = z.object({
  scope: z.enum(["GLOBAL", "PERSONAL"]),
  name: z.string().max(200),
  equipmentType: z.enum(["BARBELL", "DUMBBELL", "MACHINE", "CABLE", "BODYWEIGHT", "OTHER"]),
  measure: z.enum(["REPS", "SECONDS"]),
  loadDirection: z.enum(["ADDED", "ASSISTED"]),
  laterality: z.enum(["BILATERAL", "UNILATERAL"]),
  bodyweightFactor: nullable(z.number().min(0)),
  defaultIncrement: nullable(z.number().positive()),
  archivedAt: nullable(instant),
  muscles: z.array(muscleEntry),
});

const workoutSessionData: z.ZodType<Schemas["SyncDataWorkoutSession"]> = z.object({
  routineDayId: nullable(uuid),
  localDate: date,
  startedAt: instant,
  finishedAt: nullable(instant),
  gymId: nullable(uuid),
  status: z.enum(["IN_PROGRESS", "COMPLETED", "INCOMPLETE", "AUTO_CLOSED", "DISCARDED"]),
  incompleteReason: nullable(z.enum(["NO_TIME", "FATIGUE", "OTHER"])),
});

const setEntryData: z.ZodType<Schemas["SyncDataSetEntry"]> = z.object({
  sessionId: uuid,
  exerciseId: uuid,
  setNumber: z.number().int().min(1),
  side: nullable(z.enum(["LEFT", "RIGHT"])),
  weight: z.number().min(0).max(1000),
  unit: z.enum(["KG", "LB"]),
  reps: nullable(z.number().int().min(0).max(200)),
  durationSeconds: nullable(z.number().int().min(0)),
  performedAt: instant,
  isWarmup: z.boolean(),
});

const gymData: z.ZodType<Schemas["SyncDataGym"]> = z.object({
  name: z.string().max(200),
  unit: z.enum(["KG", "LB"]),
  isDefault: z.boolean(),
});

const loads = z.array(z.number().min(0.25).max(100)).max(50);
const equipmentProfileData: z.ZodType<Schemas["SyncDataEquipmentProfile"]> = z.object({
  gymId: uuid,
  equipmentType: z.enum(["BARBELL", "DUMBBELL", "MACHINE", "CABLE", "BODYWEIGHT"]),
  unit: z.enum(["KG", "LB", "MACHINE_UNITS"]),
  barWeight: nullable(z.number().min(0).max(50)),
  bars: z.array(z.number().min(0).max(50)).max(50).default([]),
  plates: loads,
  rack: loads,
  addedLoads: loads,
});

const deloadPeriodData: z.ZodType<Schemas["SyncDataDeloadPeriod"]> = z.object({
  startsOn: date,
  endsOn: date,
});

const pausePeriodData: z.ZodType<Schemas["SyncDataPausePeriod"]> = z.object({
  startsOn: date,
  endsOn: date,
  reason: z.enum(["TRAVEL", "ILLNESS", "OTHER"]),
});

const exerciseSettingsData: z.ZodType<Schemas["SyncDataExerciseSettings"]> = z.object({
  exerciseId: uuid,
  gymId: nullable(uuid),
  unit: z.enum(["KG", "LB"]),
  increment: nullable(z.number().positive()),
  barWeight: nullable(z.number().min(0).max(50)),
});

const bodyWeightEntryData: z.ZodType<Schemas["SyncDataBodyWeightEntry"]> = z.object({
  localDate: date,
  weightKg: z.number().min(0).max(1000),
});

const weightGoalData: z.ZodType<Schemas["SyncDataWeightGoal"]> = z.object({
  targetKg: z.number().min(0).max(1000),
});

const bodyPhaseData: z.ZodType<Schemas["SyncDataBodyPhase"]> = z.object({
  phase: z.enum(["CUT", "MAINTAIN", "BULK"]),
  startedOn: date,
  endedOn: nullable(date),
});

const weeklyKg = nullable(z.number().positive().max(5));
const profileSettingsData: z.ZodType<Schemas["SyncDataProfileSettings"]> = z.object({
  sex: nullable(z.enum(["MALE", "FEMALE"])),
  level: nullable(z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"])),
  trainingSince: nullable(month),
  cutKg: weeklyKg,
  maintainKg: weeklyKg,
  bulkFromKg: weeklyKg,
  bulkToKg: weeklyKg,
});

const envelope = { id: uuid, updatedAt: instant, deleted: z.boolean() };
const change = <E extends string, D extends z.ZodType>(entity: E, data: D) =>
  z.object({ entity: z.literal(entity), ...envelope, data });

export const syncChangeSchema = z.discriminatedUnion("entity", [
  change("routine", routineData),
  change("routineDay", routineDayData),
  change("routineExercise", routineExerciseData),
  change("personalExercise", exerciseData),
  change("globalExercise", exerciseData),
  change("workoutSession", workoutSessionData),
  change("setEntry", setEntryData),
  change("deloadPeriod", deloadPeriodData),
  change("pausePeriod", pausePeriodData),
  change("exerciseSettings", exerciseSettingsData),
  change("gym", gymData),
  change("equipmentProfile", equipmentProfileData),
  change("bodyWeightEntry", bodyWeightEntryData),
  change("weightGoal", weightGoalData),
  change("bodyPhase", bodyPhaseData),
  change("profileSettings", profileSettingsData),
]);

// Una página con un solo cambio inválido se rechaza completa: así el cursor no avanza y nada se salta.
export const pullResponseSchema = z.object({
  changes: z.array(syncChangeSchema).max(500),
  nextCursor: z.string(),
  hasMore: z.boolean(),
});

// Esquema de datos por entidad. Las tablas locales guardan estos mismos campos (más el id).
export const dataSchemas = {
  routine: routineData,
  routineDay: routineDayData,
  routineExercise: routineExerciseData,
  personalExercise: exerciseData,
  globalExercise: exerciseData,
  workoutSession: workoutSessionData,
  setEntry: setEntryData,
  deloadPeriod: deloadPeriodData,
  pausePeriod: pausePeriodData,
  exerciseSettings: exerciseSettingsData,
  gym: gymData,
  equipmentProfile: equipmentProfileData,
  bodyWeightEntry: bodyWeightEntryData,
  weightGoal: weightGoalData,
  bodyPhase: bodyPhaseData,
  profileSettings: profileSettingsData,
} as const;

export type EntityName = keyof typeof dataSchemas;
// `globalExercise` solo llega por pull: nunca se escribe ni se envía.
export type WritableEntity = Exclude<EntityName, "globalExercise">;

export type ParsedChange = z.infer<typeof syncChangeSchema>;
export type ParsedPullResponse = z.infer<typeof pullResponseSchema>;

// Verificación de alineación con el contrato: el cambio parseado debe caber en SyncChange.
type ContractAligned = ParsedChange extends Schemas["SyncChange"] ? true : never;
export const contractAligned: ContractAligned = true;
