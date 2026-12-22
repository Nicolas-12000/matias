// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Escribe src/app/tokens.css desde packages/design-tokens (una sola fuente, DESIGN.md §13).
import { build } from "esbuild";
import { writeFileSync } from "node:fs";

export async function tokensStylesheet() {
  const { outputFiles } = await build({
    entryPoints: ["packages/design-tokens/src/index.ts"], bundle: true, format: "esm", write: false,
  });
  const source = Buffer.from(outputFiles[0].contents).toString("base64");
  return (await import(`data:text/javascript;base64,${source}`)).buildStylesheet();
}

if (import.meta.url === `file://${process.argv[1]}`) writeFileSync("src/app/tokens.css", await tokensStylesheet());
