// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Next 16 con exportación estática no sirve el service worker desde una ruta, así que se compila
// después del export: esbuild empaqueta sw/sw.ts y Serwist inyecta la lista de archivos del build.
import { injectManifest } from "@serwist/build";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Lo que nadie necesita sin conexión en el gym: sin esto cada instalación baja casi el doble. */
function onlineOnly(outDir) {
  const index = readFileSync(join(outDir, "index.html"), "utf8");
  // Los navegadores con service worker nunca piden los polyfills `noModule`.
  const polyfills = [...index.matchAll(/<script src="\/([^"]+)"[^>]* noModule/g)].map(([, src]) => src);
  // De las fuentes, Next marca con `.p.` las latinas; cirílico, griego y vietnamita se piden solo si hacen falta.
  return [...polyfills, "brand/share.png", "brand/invitation.png", "brand/splash-*.png", "robots.txt", "llms.txt", "_next/static/media/!(*.p.*).woff2"];
}

export async function buildServiceWorker(outDir, swSource = "sw/sw.ts") {
  const swDest = join(outDir, "sw.js");
  await build({ entryPoints: [swSource], outfile: swDest, bundle: true, minify: true, format: "iife", target: "es2022" });
  const result = await injectManifest({
    swSrc: swDest,
    swDest,
    globDirectory: outDir,
    // El nombre ya cambia con el contenido: sin revisión, instalar no vuelve a bajar lo que la página acaba de traer.
    dontCacheBustURLsMatching: /_next\/static\//,
    globPatterns: ["**/*.{html,js,css,woff2,ico,svg,png,webp,avif,json,txt}"],
    // El propio sw.js y el archivo de cabeceras no se precargan.
    globIgnores: ["sw.js", "_headers", "**/__next.*", "404.html", ...onlineOnly(outDir)],
  });
  if (result.warnings.length) throw new Error(result.warnings.join("\n"));
  return result;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { count, size } = await buildServiceWorker("out");
  console.log(`service worker: ${count} precached files, ${(size / 1024).toFixed(0)} KB`);
}
