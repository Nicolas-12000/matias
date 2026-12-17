// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Next 16 con exportación estática no sirve el service worker desde una ruta, así que se compila
// después del export: esbuild empaqueta sw/sw.ts y Serwist inyecta la lista de archivos del build.
import { injectManifest } from "@serwist/build";
import { build } from "esbuild";
import { join } from "node:path";

export async function buildServiceWorker(outDir, swSource = "sw/sw.ts") {
  const swDest = join(outDir, "sw.js");
  await build({ entryPoints: [swSource], outfile: swDest, bundle: true, minify: true, format: "iife", target: "es2022" });
  const result = await injectManifest({
    swSrc: swDest,
    swDest,
    globDirectory: outDir,
    globPatterns: ["**/*.{html,js,css,woff2,ico,svg,png,webp,avif,json,txt}"],
    // El propio sw.js y los archivos del host no se precargan.
    globIgnores: ["sw.js", "_headers", "customHttp.yml", "**/__next.*", "404.html"],
  });
  if (result.warnings.length) throw new Error(result.warnings.join("\n"));
  return result;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { count, size } = await buildServiceWorker("out");
  console.log(`service worker: ${count} precached files, ${(size / 1024).toFixed(0)} KB`);
}
