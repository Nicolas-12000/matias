// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

/** Versión de la web que se declara a la API (`X-Client-Version`). Sube con cada cambio de contrato. */
export const APP_VERSION = "0.1.0";

/** Una petición colgada cuenta como sin conexión: la API responde en 10 s como mucho (AGENTS.md §10.3). */
export const REQUEST_TIMEOUT_MS = 15_000;

/** Dirección pública del sitio (`NEXT_PUBLIC_SITE_URL`). Un build sin ella se detiene (next.config.ts); la local es solo de desarrollo. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Solo entran cuentas que ya existen (REQ-SITE-5). Se elige en el build con `SITE_MODE`. */
export const RESERVED = process.env.NEXT_PUBLIC_SITE_MODE === "reserved";
/** Una dirección de prueba sin https, o el sitio reservado, piden no salir en buscadores. */
export const INDEXABLE = !RESERVED && SITE_URL.startsWith("https://");

/** Cómo se ve un enlace al compartirlo. Quien cambie `openGraph` en una página parte de aquí: Next no mezcla los dos. */
export const SHARE = {
  type: "website" as const, siteName: es.app.name, locale: "es_CO", url: "./",
  images: [{ url: "/brand/share.png", width: 1200, height: 630, alt: es.site.share.alt }],
};
