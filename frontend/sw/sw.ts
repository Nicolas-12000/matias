// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import Dexie from "dexie";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import { databaseName } from "../packages/local-db/src/database-name";
import { readAccount } from "../src/lib/auth/account";
import { restAlarm, showResting, showRestNotice } from "../src/lib/rest-alarm";
import { GENERIC, reminderText, type Reminder } from "../src/lib/reminder-text";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Solo se guarda el build estático (precache). La API y el login NUNCA pasan por una caché:
// una caché mal puesta no puede filtrar ni congelar datos de nadie.
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // Sin skipWaiting automático: la versión nueva se activa al reabrir o cuando la persona lo acepta.
  // Los filtros van en la URL (?rango=…): la página guardada es la misma con o sin ellos.
  precacheOptions: { ignoreURLParametersMatching: [/.*/] },
  skipWaiting: false,
  clientsClaim: false,
  navigationPreload: false,
  runtimeCaching: [
    { matcher: ({ url }) => url.pathname.startsWith("/v1/"), handler: new NetworkOnly() },
    { matcher: ({ url }) => url.pathname.startsWith("/oidc/"), handler: new NetworkOnly() },
  ],
});

/** Con la app a la vista no hace falta avisar: la cuenta ya lo dice. */
async function restOver(): Promise<void> {
  const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (open.every((client) => client.visibilityState !== "visible")) await showRestNotice(self.registration);
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
  if (event.data?.type === "REST") event.waitUntil(restAlarm(event.data.until, { resting: (until) => showResting(self.registration, until), over: restOver }));
});

/** Se abre sin esquema y solo para leer: una app en otra versión no se bloquea ni se migra desde aquí. */
async function reminder(): Promise<Reminder> {
  const account = await readAccount();
  if (!account) return GENERIC;
  const db = await new Dexie(databaseName(account.userId)).open();
  try { return await reminderText(db); } finally { db.close(); }
}

// El navegador exige mostrar algo en cada push: si los datos no se pueden leer, va el texto general.
self.addEventListener("push", (event) => {
  event.waitUntil(reminder().catch(() => GENERIC).then(({ title, body, icon }) =>
    self.registration.showNotification(title, { body, tag: "daily", icon, badge: "/brand/notice-badge.png", lang: "es" })));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window" }).then(async ([open]) => {
    if (!open) return void (await self.clients.openWindow("/app"));
    await open.focus();
    // Una pestaña que este service worker no controla no se puede mover: basta con traerla al frente.
    await open.navigate("/app").catch(() => undefined);
  }));
});

serwist.addEventListeners();
