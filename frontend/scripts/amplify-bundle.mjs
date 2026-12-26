// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Empaqueta `out/` como lo espera el Amplify nuevo (ADR-010): los archivos en `.amplify/static` y un
// manifiesto con las cabeceras, las URLs limpias y la página 404.
import { cpSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { htmlFiles, IMMUTABLE, securityHeaders } from "./security-headers.mjs";

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// El HTML tampoco se cachea: una página de otro build no coincidiría con los hashes del CSP nuevo.
const cacheControl = "no-cache";

export function writeAmplifyBundle(outDir, bundleDir, connect) {
  // Cada página lleva solo los hashes de sus scripts: los de todas juntas suman 12 KB en cada respuesta.
  const page = (source, file) => ({
    source,
    target: { kind: "rewrite", targetUri: `/${file}`, cacheControl },
    headers: securityHeaders([join(outDir, file)], connect),
  });
  const pages = htmlFiles(outDir).map((file) => relative(outDir, file)).filter((file) => !["index.html", "404.html"].includes(file)).sort();
  // Se evalúan en orden: las de tipo `headers` suman sus cabeceras y siguen; en las demás gana la primera.
  const routes = [
    { source: "^/.*$", target: { kind: "headers" }, headers: securityHeaders([], connect) },
    { source: "^/_next/static/.*$", target: { kind: "static", cacheControl: IMMUTABLE } },
    // El service worker guarda las páginas por su nombre con `.html`, así que ese nombre lleva la misma política.
    page("^/(index\\.html)?$", "index.html"),
    ...pages.map((file) => page(`^/${escape(file.slice(0, -".html".length))}(\\.html|/)?$`, file)),
    { source: "^/.*\\.[a-z0-9]+$", target: { kind: "static", cacheControl } },
    { ...page("^/.*$", "404.html"), statusCode: 404 },
  ];
  rmSync(bundleDir, { recursive: true, force: true });
  cpSync(outDir, join(bundleDir, "static"), { recursive: true, filter: (source) => basename(source) !== "_headers" });
  writeFileSync(join(bundleDir, "deployment-manifest.json"), JSON.stringify({ version: 1, routes, compute: {}, staticAssets: "static" }, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) writeAmplifyBundle("out", ".amplify");
