// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { REST_TAG, showRestNotice } from "./rest-alarm";

const registration = () => navigator.serviceWorker?.getRegistration();

/** Falta decidir si se quiere el aviso. En iPhone no se ofrece: el sistema pausa la app al salir y no llegaría (REQ-REST-5). */
export const canAskRestNotice = () => "Notification" in window && "serviceWorker" in navigator && Notification.permission === "default" && !("standalone" in navigator);

/** Al salir de la app, el service worker espera el final del descanso: el celular puede pausar la página. `null` lo cancela. */
export async function handOverRest(until: number | null): Promise<void> {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  (await registration())?.active?.postMessage({ type: "REST", until });
}

/** El descanso terminó y la persona está en otra app o pestaña. Lo hace el dispositivo, sin servidor ni señal. */
export async function notifyRestOver(): Promise<void> {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
  const target = await registration();
  if (target) await showRestNotice(target);
}

/** Al volver a la app, el aviso ya cumplió. */
export async function clearRestNotice(): Promise<void> {
  for (const notice of (await (await registration())?.getNotifications?.({ tag: REST_TAG })) ?? []) notice.close();
}
