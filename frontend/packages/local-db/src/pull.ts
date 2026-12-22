// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { EntityRow, MatiasDatabase } from "./db";
import { tableName } from "./db";
import { naturalKeyOf } from "./natural-key";
import { pullResponseSchema } from "./schemas";

// Aplica una página del pull en una sola transacción, con el cursor dentro de ella: un fallo a mitad
// no puede dejar cambios sin cursor ni cursor sin cambios. Una página inválida no toca nada.
export async function applyPullPage(db: MatiasDatabase, rawPage: unknown): Promise<{ hasMore: boolean }> {
  const page = pullResponseSchema.parse(rawPage);
  const tables = [...new Set(page.changes.map((c) => tableName(c.entity)))].map((name) => db.table<EntityRow, string>(name));

  await db.transaction("rw", [...tables, db.outbox, db.meta], async () => {
    const pending = new Set(await db.outbox.toCollection().primaryKeys().then(() => db.outbox.toArray()).then((ops) => ops.map((op) => op.entityId)));
    for (const change of page.changes) {
      // Lo que el usuario cambió aquí y aún no se envió gana: se envía y el servidor resuelve por fecha.
      if (pending.has(change.id)) continue;
      const table = db.table<EntityRow, string>(tableName(change.entity));
      if (change.deleted) {
        await table.delete(change.id);
        continue;
      }
      const data = change.data as Record<string, unknown>;
      const writable = change.entity !== "globalExercise" ? naturalKeyOf(change.entity, data) : undefined;
      await table.put({ ...data, id: change.id, clientUpdatedAt: change.updatedAt, ...(writable && { naturalKey: writable }) });
    }
    await db.meta.put({ key: "cursor", value: page.nextCursor });
  });
  return { hasMore: page.hasMore };
}
