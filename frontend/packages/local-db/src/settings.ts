// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import type { EntityRow, MatiasDatabase } from "./db";
import { rowData } from "./db";
import { newId } from "./ids";
import { writeEntity } from "./store";

export type ProfileSettings = Schemas["SyncDataProfileSettings"];
export const DEFAULT_SETTINGS: ProfileSettings = {
  sex: null, level: null, trainingSince: null, cutKg: null, maintainKg: null, bulkFromKg: null, bulkToKg: null,
};

const table = (db: MatiasDatabase) => db.table<EntityRow, string>("profileSettings");
/** Lo que la persona cuenta de sí, o los valores de siempre (REQ-SETTINGS). */
export async function readSettings(db: MatiasDatabase): Promise<ProfileSettings> {
  const row = await table(db).toCollection().first();
  if (!row) return DEFAULT_SETTINGS;
  // Solo lo que existe hoy: una fila vieja puede traer campos retirados y el servidor los rechaza.
  const data = rowData(row);
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, initial]) => [key, data[key] ?? initial])) as ProfileSettings;
}

export function saveSettings(db: MatiasDatabase, change: Partial<ProfileSettings>): Promise<void> {
  return db.transaction("rw", table(db), db.outbox, async () => {
    const id = (await table(db).toCollection().first())?.id ?? newId();
    await writeEntity(db, { opId: newId(), entity: "profileSettings", entityId: id, data: { ...(await readSettings(db)), ...change }, now: new Date().toISOString() });
  });
}
