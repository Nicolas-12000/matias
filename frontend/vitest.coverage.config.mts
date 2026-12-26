// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { defineConfig } from "vitest/config";

// Una sola cobertura de la web y sus paquetes para SonarQube (AGENTS.md §9.1): `pnpm coverage`.
export default defineConfig({
  test: {
    projects: ["vitest.config.mts", "packages/{engine,local-db,i18n}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "packages/{engine,local-db,i18n}/src/**/*.ts"],
      exclude: ["**/*.test.ts", "**/*.bench.ts", "**/*.d.ts"],
      // Rutas desde la raíz del repo, que es desde donde lee Sonar.
      reporter: ["text-summary", ["lcovonly", { projectRoot: ".." }]],
    },
  },
});
