// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { EntityRow, MatiasDatabase, OutboxOperation } from "./db";
import { tableName } from "./db";
import { naturalKeyOf } from "./natural-key";
import { dataSchemas, type WritableEntity } from "./schemas";

export type WriteInput = {
  opId: string; // nace al tocar el botón: un reintento reusa la misma llave
  entity: WritableEntity;
  entityId: string;
  data: Record<string, unknown>;
  now: string;
};

// El servidor rechaza campos desconocidos: estos campos llegan en el pull pero no se envían.
const PUSH_OMIT: Partial<Record<WritableEntity, readonly string[]>> = {
  routine: ["copiedFromId"],
  personalExercise: ["scope", "archivedAt"],
};

export function toPushPayload(entity: WritableEntity, data: Record<string, unknown>): Record<string, unknown> {
  const omit = new Set(PUSH_OMIT[entity] ?? []);
  return Object.fromEntries(Object.entries(data).filter(([key]) => !omit.has(key)));
}

// Armar una rutina son muchos toques sobre lo mismo: sin enviar aún, solo viaja el último estado. Conserva su turno,
// así una rutina sigue saliendo antes que sus días, y lleva otra llave, así lo que ya va en camino no borra lo nuevo.
// Solo las rutinas: en una sesión el orden entre sus series y su cierre sí importa.
const MERGED: ReadonlySet<WritableEntity> = new Set(["routine", "routineDay", "routineExercise"]);
async function pendingEdit(db: MatiasDatabase, entity: WritableEntity, entityId: string): Promise<{ seq?: number }> {
  if (!MERGED.has(entity)) return {};
  const last = (await db.outbox.where("entityId").equals(entityId).sortBy("seq")).at(-1);
  return last?.action === "UPSERT" ? { seq: last.seq } : {};
}

// Una por persona: el servidor las guarda con el id del dueño y otro id lo rechaza.
const SINGLE: ReadonlySet<WritableEntity> = new Set(["weightGoal", "profileSettings"]);
export const rowIdFor = (db: MatiasDatabase, entity: WritableEntity, id: string): string => (SINGLE.has(entity) && db.ownerId) || id;

// Escribe la fila y encola la operación en UNA transacción: nunca queda una sin la otra.
export async function writeEntity(db: MatiasDatabase, input: WriteInput): Promise<void> {
  const data = dataSchemas[input.entity].parse(input.data) as Record<string, unknown>;
  const table = db.table<EntityRow, string>(tableName(input.entity));
  const naturalKey = naturalKeyOf(input.entity, data);

  await db.transaction("rw", table, db.outbox, async () => {
    const existing = naturalKey ? await table.where("naturalKey").equals(naturalKey).first() : undefined;
    const entityId = existing?.id ?? rowIdFor(db, input.entity, input.entityId);
    if (SINGLE.has(input.entity)) await table.clear();
    await table.put({ ...data, id: entityId, clientUpdatedAt: input.now, ...(naturalKey && { naturalKey }) });
    if (db.queueOperations) {
      await db.outbox.put({
        ...(await pendingEdit(db, input.entity, entityId)),
        opId: input.opId, entity: input.entity, action: "UPSERT", entityId, clientUpdatedAt: input.now, payload: toPushPayload(input.entity, data),
      });
    }
  });
}

export async function deleteEntity(
  db: MatiasDatabase,
  input: Pick<WriteInput, "opId" | "entity" | "entityId" | "now">,
): Promise<void> {
  const table = db.table<EntityRow, string>(tableName(input.entity));
  await db.transaction("rw", table, db.outbox, async () => {
    await table.delete(input.entityId);
    const entityId = rowIdFor(db, input.entity, input.entityId);
    if (db.queueOperations) {
      await db.outbox.add({
        opId: input.opId, entity: input.entity, action: "DELETE", entityId,
        clientUpdatedAt: input.now, payload: null,
      });
    }
  });
}

export const pendingCount = (db: MatiasDatabase): Promise<number> => db.outbox.count();

// Orden de llegada: una rutina siempre sale antes que sus días.
export const takeBatch = (db: MatiasDatabase, limit: number): Promise<OutboxOperation[]> =>
  db.outbox.orderBy("seq").limit(limit).toArray();

export async function removeApplied(db: MatiasDatabase, opIds: string[]): Promise<void> {
  await db.outbox.where("opId").anyOf(opIds).delete();
}
