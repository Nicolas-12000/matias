// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

const TAG = "rest";
const registration = () => navigator.serviceWorker?.getRegistration();

/** Falta decidir si se quiere el aviso. En iPhone no se ofrece: el sistema pausa la app al salir y no llegaría (REQ-REST-5). */
export const canAskRestNotice = () => "Notification" in window && "serviceWorker" in navigator && Notification.permission === "default" && !("standalone" in navigator);

/** El descanso terminó y la persona está en otra app o pestaña. Lo hace el dispositivo, sin servidor ni señal. */
export async function notifyRestOver(): Promise<void> {
  if (!document.hidden || !("Notification" in window) || Notification.permission !== "granted") return;
  await (await registration())?.showNotification(es.push.restOver, { body: es.push.restOverBody, tag: TAG, icon: "/brand/notice-workout.png", badge: "/brand/notice-badge.png", lang: "es" });
}

/** Al volver a la app, el aviso ya cumplió. */
export async function clearRestNotice(): Promise<void> {
  for (const notice of (await (await registration())?.getNotifications?.({ tag: TAG })) ?? []) notice.close();
}
