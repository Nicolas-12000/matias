// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

// La espera del descanso dentro del service worker: el navegador lo mantiene vivo aunque pause la página (REQ-REST-5).

/** Chromium detiene cualquier tarea de un service worker a los 5 minutos; queda margen para mostrar el aviso. */
export const REST_ALARM_LIMIT_MS = 290_000;

export const REST_TAG = "rest";

/** Lo muestran la página o el service worker, el que siga despierto; con la misma etiqueta nunca salen dos. */
export const showRestNotice = (target: ServiceWorkerRegistration) =>
  target.showNotification(es.push.restOver, { body: es.push.restOverBody, tag: REST_TAG, icon: "/brand/notice-workout.png", badge: "/brand/notice-badge.png", lang: "es" });

let latest = 0;

/** Espera hasta `until` y avisa. Una llamada nueva reemplaza a la anterior; `null` solo la cancela. */
export async function restAlarm(until: number | null, notify: () => Promise<void>): Promise<void> {
  latest += 1;
  const turn = latest;
  const wait = until === null ? 0 : until - Date.now();
  if (!(wait > 0 && wait <= REST_ALARM_LIMIT_MS)) return;
  await new Promise((resolve) => setTimeout(resolve, wait));
  if (turn === latest) await notify();
}
