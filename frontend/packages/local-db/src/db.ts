// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import Dexie, { type Table, type Transaction } from "dexie";
import { naturalKeyOf } from "./natural-key";
import type { EntityName } from "./schemas";

export type EntityRow = {
  id: string;
  clientUpdatedAt: string;
  // Llave natural (categoría A, AGENTS.md §7): un segundo toque reusa la fila en vez de duplicarla.
  naturalKey?: string;
  [field: string]: unknown;
};

const LOCAL_FIELDS = new Set(["id", "clientUpdatedAt", "naturalKey"]);
/** Los campos de contrato de una fila, sin los que solo existen en el celular. */
export const rowData = (row: EntityRow): Record<string, unknown> =>
  Object.fromEntries(Object.entries(row).filter(([key]) => !LOCAL_FIELDS.has(key)));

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
  // Versión 2: unidad por serie, estado de sesión, gimnasios y perfiles de equipo.
  {
    outbox: "++seq, &opId, entityId",
    meta: "key",
    routine: "id",
    routineDay: "id, routineId",
    routineExercise: "id, routineDayId, exerciseId",
    exercise: "id, scope",
    workoutSession: "id, localDate, status",
    setEntry: "id, sessionId, [exerciseId+performedAt], &naturalKey",
    deloadPeriod: "id",
    pausePeriod: "id",
    exerciseSettings: "id, exerciseId, &naturalKey",
    bodyWeightEntry: "id, &naturalKey",
    weightGoal: "id",
    bodyPhase: "id, startedOn",
    gym: "id",
    equipmentProfile: "id, gymId, &naturalKey",
  },
];

type Json = Record<string, unknown>;
// Valores que la versión 1 no guardaba. Se aplican a filas y a operaciones pendientes de la outbox
// (el servidor rechaza un payload al que le falten campos).
const V2_DEFAULTS: Partial<Record<OutboxOperation["entity"], (data: Json) => Json>> = {
  workoutSession: (d) => ({ gymId: null, incompleteReason: null, status: d.finishedAt ? "COMPLETED" : "IN_PROGRESS", ...d }),
  setEntry: (d) => ({ unit: "KG", isWarmup: false, ...d }),
  exerciseSettings: (d) => ({ gymId: null, unit: "KG", increment: null, barWeight: null, ...d }),
};

function upgradeToV2(tx: Transaction): Promise<unknown> {
  const rows = (table: string, entity: OutboxOperation["entity"]) =>
    tx.table(table).toCollection().modify((row: EntityRow) => {
      Object.assign(row, V2_DEFAULTS[entity]?.(row));
      const key = naturalKeyOf(entity, row);
      if (key) row.naturalKey = key;
    });
  const outbox = tx.table("outbox").toCollection().modify((op: OutboxOperation) => {
    if (op.payload) op.payload = V2_DEFAULTS[op.entity]?.(op.payload) ?? op.payload;
  });
  return Promise.all([
    rows("workoutSession", "workoutSession"), rows("setEntry", "setEntry"), rows("exerciseSettings", "exerciseSettings"), outbox,
  ]);
}

export type MatiasDatabase = Dexie & {
  outbox: Table<OutboxOperation, number>;
  meta: Table<MetaRow, string>;
  // La demo no encola operaciones (sync apagado); al adoptarla se generan desde las filas.
  queueOperations: boolean;
  // Dueño de la base; null en la demo.
  ownerId: string | null;
};

// Una base por persona: iniciar sesión con otra cuenta nunca lee la anterior (plan: caché por usuario).
export { databaseName } from "./database-name";

export function openDatabase(name: string, options: { queueOperations?: boolean; ownerId?: string } = {}): MatiasDatabase {
  const db = new Dexie(name) as MatiasDatabase;
  STORES_BY_VERSION.forEach((stores, index) => {
    const version = db.version(index + 1).stores(stores);
    if (index === 1) version.upgrade(upgradeToV2);
  });
  db.queueOperations = options.queueOperations ?? true;
  db.ownerId = options.ownerId ?? null;
  return db;
}

// Las tablas de ejercicios globales y personales son la misma: se distinguen por `scope`.
export const tableName = (entity: EntityName): string =>
  entity === "personalExercise" || entity === "globalExercise" ? "exercise" : entity;
