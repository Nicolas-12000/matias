// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";

// El descanso dentro del service worker: el navegador lo mantiene vivo aunque pause la página (REQ-REST-5).
// Android puede congelar el navegador entero a los 10 segundos de salir. Por eso, al salir, primero queda
// escrita la hora en que termina, en silencio, y después se intenta avisar en el momento justo.

/** Chromium detiene cualquier tarea de un service worker a los 5 minutos; queda margen para mostrar el aviso. */
export const REST_ALARM_LIMIT_MS = 290_000;
/** Si el celular estuvo congelado, un aviso que llega más tarde que esto ya no sirve. */
export const REST_LATE_MS = 60_000;

export const REST_TAG = "rest";

// `renotify` falta en los tipos de TypeScript. Sin él, reemplazar el aviso silencioso tampoco sonaría.
type Options = NotificationOptions & { renotify?: boolean };
const common: Options = { tag: REST_TAG, icon: "/brand/notice-workout.png", badge: "/brand/notice-badge.png", lang: "es" };
const clock = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", second: "2-digit" });

/** Al salir de la app: no suena, y es cierto aunque el celular congele todo un segundo después. */
export const showResting = (target: ServiceWorkerRegistration, until: number): Promise<void> => {
  const options: Options = { ...common, body: es.push.restingBody, silent: true };
  return target.showNotification(interpolate(es.push.resting, { time: clock.format(until) }), options);
};

/** Reemplaza al anterior y ahora sí avisa, una sola vez. */
export const showRestNotice = (target: ServiceWorkerRegistration): Promise<void> => {
  const options: Options = { ...common, body: es.push.restOverBody, renotify: true };
  return target.showNotification(es.push.restOver, options);
};

let latest = 0;

/** Espera hasta `until` y avisa. Una llamada nueva reemplaza a la anterior; `null` solo la cancela. */
export async function restAlarm(until: number | null, { resting, over }: { resting: (until: number) => Promise<void>; over: () => Promise<void> }): Promise<void> {
  latest += 1;
  const turn = latest;
  if (until === null || until <= Date.now()) return;
  await resting(until);
  const wait = until - Date.now();
  // Con más tiempo del que el navegador deja esperar, la página vuelve a pedirlo cuando ya quepa.
  if (turn !== latest || wait > REST_ALARM_LIMIT_MS) return;
  await new Promise((resolve) => setTimeout(resolve, wait));
  if (turn === latest && Date.now() - until <= REST_LATE_MS) await over();
}
