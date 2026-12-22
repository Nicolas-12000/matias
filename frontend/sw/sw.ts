// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";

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

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

serwist.addEventListeners();
