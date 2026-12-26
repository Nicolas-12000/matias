// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { createSyncScheduler, pendingCount, runSync, withSyncLock, type MatiasDatabase } from "@matias/local-db";
import Dexie, { liveQuery } from "dexie";
import { openWithCatalog } from "@/lib/db";
import { APP_VERSION } from "@/lib/site";
import { createFetchTransport } from "@/lib/transport";
import { session } from "./client";
import { AUTH_CONFIG } from "./provider";

const PREFIX = "matias-athlete-";
/** `rejected`: el servidor no aceptó un cambio, y lo que se ve aquí ya no es lo que quedó. */
export type AthleteStatus = "loading" | "saved" | "saving" | "waiting" | "rejected";
export type OpenAthlete = { db: MatiasDatabase; close: () => void };

/**
 * La rutina y el progreso de quien se entrena, en una base aparte de la propia: nunca se mezclan. Trae los
 * cambios al abrir y envía los del entrenador; no pregunta por turnos (REQ-COACH-7).
 */
export async function openAthlete(id: string, onStatus: (status: AthleteStatus) => void): Promise<OpenAthlete> {
  const db = await openWithCatalog(PREFIX + id);
  const transport = createFetchTransport({ baseUrl: AUTH_CONFIG.apiUrl, token: session.token, version: APP_VERSION, path: `/v1/coaching/athletes/${id}/sync` });
  // Otro candado: la sincronización propia no debe esperar a esta ni al revés.
  const locks = { request: <R>(_: string, options: { ifAvailable: true }, callback: (lock: object | null) => Promise<R>) => navigator.locks.request(PREFIX + id, options, callback) as Promise<R> };
  let pull = true;
  let rejected = false;
  let closed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  const tell = (status: AthleteStatus) => { if (!closed) onStatus(rejected ? "rejected" : status); };

  async function run(): Promise<void> {
    clearTimeout(retry);
    const again = (inMs: number) => { if (!closed) retry = setTimeout(() => void run(), inMs); };
    try {
      const attempt = () => runSync(db, transport, { now: Date.now, random: Math.random, pull });
      const outcome = await withSyncLock(async () => {
        const first = await attempt();
        if (first.status !== "auth") return first;
        session.drop();
        return attempt();
      }, locks);
      if (!outcome.ran) return again(1_000);
      const { value } = outcome;
      if (value.status !== "done") {
        tell("waiting");
        if (value.status === "waiting") again(Math.max(value.until - Date.now(), 5_000));
        return;
      }
      pull = false;
      rejected ||= value.rejected > 0;
      tell((await pendingCount(db)) > 0 ? "saving" : "saved");
    } catch {
      tell("waiting");
    }
  }
  const scheduler = createSyncScheduler(() => void run());
  let last = 0;
  const queue = liveQuery(() => pendingCount(db)).subscribe((pending) => {
    if (pending > last) { tell("saving"); scheduler.schedule(); }
    last = pending;
  });
  void run();
  return {
    db,
    close() {
      closed = true;
      clearTimeout(retry);
      queue.unsubscribe();
      scheduler.cancel();
      // Lo último que se cambió sale ya. Si algo se rechazó, la copia se tira: la próxima vez baja la buena.
      void (last > 0 ? run() : Promise.resolve()).finally(() => (rejected ? db.delete() : db.close()));
    },
  };
}

/** Borra de este dispositivo los datos de quien ya no dio acceso. Sin argumentos, los de todos. */
export async function forgetAthletes(keep: string[] = []): Promise<void> {
  const names = (await Dexie.getDatabaseNames()).filter((name) => name.startsWith(PREFIX) && !keep.includes(name.slice(PREFIX.length)));
  await Promise.all(names.map((name) => Dexie.delete(name)));
}
