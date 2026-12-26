// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { defineConfig } from "@playwright/test";

const PORT = 4173;
// En CI se instala el navegador con `playwright install`; en local se puede apuntar a otro con esta variable.
// El modo reservado es otro build: `pnpm e2e:reserved` lo hace y corre solo sus pruebas.
const RESERVED_SPEC = "**/reserved.spec.ts";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

export default defineConfig({
  testDir: "e2e",
  ...(process.env.SITE_MODE === "reserved" ? { testMatch: RESERVED_SPEC } : { testIgnore: RESERVED_SPEC }),
  fullyParallel: true,
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${PORT}`, locale: "es-CO", timezoneId: "America/Bogota", launchOptions: { executablePath } },
  // El servidor lo levanta `pnpm e2e` (scripts/e2e.mjs) con las cabeceras de producción: así también se prueba la CSP.
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
});
