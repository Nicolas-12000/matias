// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Una exportación estática no puede usar `headers()` de Next ni nonces. Este script corre después del
// build: calcula el hash de cada script en línea y escribe las cabeceras para el host
// en `_headers` (Cloudflare Pages y Netlify). Para Amplify las empaqueta amplify-bundle.mjs.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });
}

export function inlineScriptHashes(files) {
  const hashes = new Set();
  // Los scripts en línea de Next no llevan `>` dentro del atributo ni anidan <script>.
  const inline = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
  for (const file of files) {
    for (const [, body] of readFileSync(file, "utf8").matchAll(inline)) {
      if (body) hashes.add(`'sha256-${createHash("sha256").update(body).digest("base64")}'`);
    }
  }
  return hashes;
}

export function buildContentSecurityPolicy(hashes, { connect }) {
  return [
    "default-src 'self'",
    `script-src 'self' ${[...hashes].sort().join(" ")}`.trim(),
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${["'self'", ...connect].join(" ")}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const STATIC_HEADERS = {
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "geolocation=(), camera=(), microphone=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

export const IMMUTABLE = "public, max-age=31536000, immutable";

/** Las cabeceras para esas páginas; el destino del `connect-src` sale de las variables del build. */
export function securityHeaders(files, connect = [process.env.NEXT_PUBLIC_API_URL, process.env.NEXT_PUBLIC_AUTH_URL].filter(Boolean)) {
  return { "Content-Security-Policy": buildContentSecurityPolicy(inlineScriptHashes(files), { connect }), ...STATIC_HEADERS };
}

export function writeHeadersFile(outDir, connect) {
  const rules = [
    ["/*", securityHeaders(htmlFiles(outDir), connect)],
    ["/_next/static/*", { "Cache-Control": IMMUTABLE }],
    // Un service worker cacheado "para siempre" dejaría una versión vieja pegada.
    ["/sw.js", { "Cache-Control": "no-cache" }],
  ];
  const plain = rules.map(([path, headers]) => `${path}\n${Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join("\n")}`).join("\n\n");
  writeFileSync(join(outDir, "_headers"), `${plain}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) writeHeadersFile("out");
