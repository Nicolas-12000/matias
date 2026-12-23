// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Versión de la web que se declara a la API (`X-Client-Version`). Sube con cada cambio de contrato. */
export const APP_VERSION = "0.1.0";

/** Una petición colgada cuenta como sin conexión: la API responde en 10 s como mucho (AGENTS.md §10.3). */
export const REQUEST_TIMEOUT_MS = 15_000;

/** Dirección pública del sitio. Se fija en el build (`NEXT_PUBLIC_SITE_URL`); sin ella, la de desarrollo. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
