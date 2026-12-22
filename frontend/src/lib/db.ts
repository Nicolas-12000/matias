// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { databaseName, newId, openDatabase, writeEntity, type EntityRow, type MatiasDatabase, type WritableEntity } from "@matias/local-db";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useState } from "react";
import catalog from "@/data/catalog.json";
import { readAccount } from "@/lib/auth/account";

let current: Promise<MatiasDatabase> | undefined;

const seedCatalog = (db: MatiasDatabase) =>
  db.table<EntityRow>("exercise").bulkPut(catalog.map((e) => ({ ...e, clientUpdatedAt: "2026-01-01T00:00:00.000Z" })));

export async function openDemo(): Promise<MatiasDatabase> {
  // Sin cuenta: sync apagado, nada se encola (AGENTS.md §2, «Demo»).
  const db = openDatabase(databaseName(null), { queueOperations: false });
  if ((await db.table("exercise").where("scope").equals("GLOBAL").count()) !== catalog.length) await seedCatalog(db);
  return db;
}

export async function openAccountDb(userId: string): Promise<MatiasDatabase> {
  const db = openDatabase(databaseName(userId));
  // Solo la primera vez: después el catálogo es el del servidor, con lo que el admin haya cambiado.
  if ((await db.table("exercise").count()) === 0) await seedCatalog(db);
  return db;
}

async function openCurrent(): Promise<MatiasDatabase> {
  const account = await readAccount();
  return account ? openAccountDb(account.userId) : openDemo();
}

/** La base de esta persona. Solo se llama en el navegador: desde un efecto, un toque o `useLive`. */
export const getDb = (): Promise<MatiasDatabase> => (current ??= openCurrent());

/** Consulta viva: la pantalla se actualiza sola cuando cambia IndexedDB. `undefined` mientras carga. */
export function useLive<T>(query: (db: MatiasDatabase) => Promise<T>, deps: unknown[]): T | undefined {
  // Se abre fuera de la consulta: dentro de una consulta viva Dexie solo deja leer, y abrir siembra el catálogo.
  const [db, setDb] = useState<MatiasDatabase>();
  useEffect(() => { void getDb().then(setDb); }, []);
  return useLiveQuery(() => (db ? query(db) : undefined), [db, ...deps]);
}

export const write = async (entity: WritableEntity, entityId: string, data: Record<string, unknown>): Promise<void> =>
  writeEntity(await getDb(), { opId: newId(), entity, entityId, data, now: new Date().toISOString() });
