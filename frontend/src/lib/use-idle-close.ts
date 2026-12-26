// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { closeIdleSessions, newId } from "@matias/local-db";
import { useEffect } from "react";
import { getDb } from "./db";

async function closeIdle(): Promise<void> {
  const db = await getDb();
  const closed = await closeIdleSessions(db, new Date().toISOString(), newId);
  const withSets = closed.find((s) => s.status === "AUTO_CLOSED");
  // El aviso se guarda: se ve una vez aunque la app se haya abierto en otra pantalla.
  if (withSets) await db.meta.put({ key: "autoClosed", value: withSets.id });
}

/** Cierra entrenos olvidados al abrir la app y al volver a ella (REQ-SESSION-3). */
export function useIdleClose(): void {
  useEffect(() => {
    const check = () => { if (document.visibilityState === "visible") void closeIdle(); };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, []);
}

/** Con un entreno abierto la pantalla no se apaga entre series; si el navegador no puede, no pasa nada. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) await lock.release();
      } catch { /* batería baja o permiso negado: la pantalla se apaga como siempre */ }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, [active]);
}
