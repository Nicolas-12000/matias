// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { createSyncScheduler, pendingCount, runSync, withSyncLock, type MatiasDatabase, type SyncResult, type Transport } from "@matias/local-db";
import { liveQuery } from "dexie";
import type { Session } from "@/lib/auth/session";
import { setSyncState } from "@/lib/sync-state";

/** Cada cuánto vale la pena preguntar por cambios de otro dispositivo. No es un sondeo: solo se mira al usar la app. */
export const PULL_EVERY_MS = 15 * 60_000;
/** Tocar muchas veces el botón no puede parecer una ráfaga de máquina (AGENTS.md §10.3). */
export const MANUAL_EVERY_MS = 3_000;
type Deps = { db: MatiasDatabase; transport: Transport; session: Pick<Session, "drop" | "expire">; locks: Parameters<typeof withSyncLock>[1]; now?: () => number };

export function createSync({ db, transport, session, locks, now = Date.now }: Deps) {
  let lastPull = -Infinity;
  let lastManual = -Infinity;
  let retry: ReturnType<typeof setTimeout> | undefined;

  async function attempt(manual: boolean): Promise<SyncResult> {
    const pull = manual || now() - lastPull >= PULL_EVERY_MS;
    const options = { now, random: Math.random, pull, manual };
    let result = await runSync(db, transport, options);
    if (result.status === "auth") {
      // Puede ser solo el token de acceso: se pide otro antes de dar la sesión por terminada.
      session.drop();
      result = await runSync(db, transport, options);
      if (result.status === "auth") await session.expire();
    }
    if (result.status === "done" && pull) lastPull = now();
    return result;
  }

  async function run(manual = false): Promise<void> {
    clearTimeout(retry);
    if (!navigator.onLine) return setSyncState({ status: "offline" });
    setSyncState({ status: "syncing" });
    try {
      const outcome = await withSyncLock(() => attempt(manual), locks);
      if (!outcome.ran) {
        // Otra pestaña está enviando: lo de esta puede haber llegado tarde a ese lote.
        const waiting = (await pendingCount(db)) > 0;
        // Con cambios sin enviar no está quieto: decir «toca para sincronizar» parecería un botón roto.
        setSyncState({ status: waiting ? "syncing" : "idle" });
        if (waiting) scheduler.schedule();
        return;
      }
      const { value } = outcome;
      setSyncState({ status: value.status === "done" ? "idle" : value.status });
      if (value.status === "waiting") retry = setTimeout(() => void run(), Math.max(value.until - now(), 5_000));
      else if (value.status === "done" && (await pendingCount(db)) > 0) scheduler.schedule();
    } catch {
      // Una respuesta que no se entiende no borra nada: los cambios siguen en la cola.
      setSyncState({ status: "error" });
    }
  }
  const scheduler = createSyncScheduler(() => void run());

  return {
    run: () => run(),
    /** Plan B a mano: envía y trae ya, sin esperar la pausa propia (REQ-SIGNIN-13). */
    async manual(): Promise<void> {
      if (now() - lastManual < MANUAL_EVERY_MS) return;
      lastManual = now();
      await run(true);
    },
    /** Trae los cambios aunque se haya preguntado hace poco. */
    pull(): Promise<void> { lastPull = -Infinity; return run(); },
    /** Empieza a vigilar la cola. Devuelve cómo detenerlo. */
    watch(): () => void {
      let last = 0;
      const queue = liveQuery(() => pendingCount(db)).subscribe((pending) => {
        setSyncState({ pending });
        if (pending > last) scheduler.schedule();
        last = pending;
      });
      const online = () => void run();
      const visible = () => { if (document.visibilityState === "visible" && now() - lastPull >= PULL_EVERY_MS) void run(); };
      window.addEventListener("online", online);
      document.addEventListener("visibilitychange", visible);
      void run();
      return () => {
        queue.unsubscribe();
        scheduler.cancel();
        clearTimeout(retry);
        window.removeEventListener("online", online);
        document.removeEventListener("visibilitychange", visible);
      };
    },
  };
}
