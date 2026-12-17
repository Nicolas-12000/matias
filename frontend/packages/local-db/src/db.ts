// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import Dexie, { type Table } from "dexie";
import type { EntityName } from "./schemas";

export type EntityRow = {
  id: string;
  clientUpdatedAt: string;
  // Llave natural (categoría A, AGENTS.md §7): un segundo toque reusa la fila en vez de duplicarla.
  naturalKey?: string;
  [field: string]: unknown;
};

export type OutboxOperation = {
  seq?: number;
  opId: string;
  entity: Exclude<EntityName, "globalExercise">;
  action: "UPSERT" | "DELETE";
  entityId: string;
  clientUpdatedAt: string;
  payload: Record<string, unknown> | null;
};

export type MetaRow = { key: string; value: unknown };

// Una versión por cambio de esquema. La outbox va en TODAS: una migración nunca la borra.
export const STORES_BY_VERSION: ReadonlyArray<Record<string, string>> = [
  {
    outbox: "++seq, &opId, entityId",
    meta: "key",
    routine: "id",
    routineDay: "id, routineId",
    routineExercise: "id, routineDayId, exerciseId",
    exercise: "id, scope",
    workoutSession: "id, localDate",
    setEntry: "id, sessionId, [exerciseId+performedAt], &naturalKey",
    deloadPeriod: "id",
    pausePeriod: "id",
    exerciseSettings: "id, exerciseId",
    bodyWeightEntry: "id, &naturalKey",
    weightGoal: "id",
    bodyPhase: "id, startedOn",
  },
];

export type MatiasDatabase = Dexie & {
  outbox: Table<OutboxOperation, number>;
  meta: Table<MetaRow, string>;
  // La demo no encola operaciones (sync apagado); al adoptarla se generan desde las filas.
  queueOperations: boolean;
};

// Una base por persona: iniciar sesión con otra cuenta nunca lee la anterior (plan: caché por usuario).
export const databaseName = (userId: string | null): string => `matias-${userId ?? "demo"}`;

export function openDatabase(name: string, options: { queueOperations?: boolean } = {}): MatiasDatabase {
  const db = new Dexie(name) as MatiasDatabase;
  STORES_BY_VERSION.forEach((stores, index) => db.version(index + 1).stores(stores));
  db.queueOperations = options.queueOperations ?? true;
  return db;
}

// Las tablas de ejercicios globales y personales son la misma: se distinguen por `scope`.
export const tableName = (entity: EntityName): string =>
  entity === "personalExercise" || entity === "globalExercise" ? "exercise" : entity;
