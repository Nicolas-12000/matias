// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { REST_ALARM_LIMIT_MS, REST_TAG } from "./rest-alarm";

const registration = () => navigator.serviceWorker?.getRegistration();
/** El sistema pausa la app al salir y el aviso no llegaría (REQ-REST-5). */
const isIPhone = () => "standalone" in navigator;

/** Falta decidir si se quiere el aviso. */
export const canAskRestNotice = () => "Notification" in window && "serviceWorker" in navigator && Notification.permission === "default" && !isIPhone();

/** Al salir de la app, el service worker espera el final del descanso: el celular puede pausar la página. `null` lo cancela. */
async function handOver(until: number | null): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted" || isIPhone()) return;
  (await registration())?.active?.postMessage({ type: "REST", until });
}

/** Al volver a la app, el aviso ya cumplió. */
async function clear(): Promise<void> {
  for (const notice of (await (await registration())?.getNotifications?.({ tag: REST_TAG })) ?? []) notice.close();
}

let resting: number | null = null;
let watching = false;
let retry: ReturnType<typeof setTimeout> | undefined;

function change(): void {
  clearTimeout(retry);
  if (!document.hidden) {
    void handOver(null).then(clear).catch(() => undefined);
    return;
  }
  if (resting === null) return;
  void handOver(resting).catch(() => undefined);
  // Un descanso largo no cabe en una sola espera del service worker: se le pide otra vez cuando falte menos.
  const early = resting - Date.now() - REST_ALARM_LIMIT_MS;
  if (early > 0) retry = setTimeout(change, early + 1_000);
}

/** El descanso en curso, o `null`. Se recuerda aunque se cambie de pantalla dentro de la app. */
export function watchRest(until: number | null): void {
  if (until === resting && watching) return;
  resting = until;
  if (!watching) document.addEventListener("visibilitychange", change);
  watching = true;
  change();
}
