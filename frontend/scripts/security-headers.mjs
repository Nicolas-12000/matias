// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Una exportación estática no puede usar `headers()` de Next ni nonces. Este script corre después del
// build: calcula el hash de cada script en línea y escribe las cabeceras para el host
// (Amplify: customHttp.yml; Cloudflare Pages y Netlify: _headers).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(path);
    return entry.name.endsWith(".html") ? [path] : [];
  });
}

export function inlineScriptHashes(outDir) {
  const hashes = new Set();
  // Los scripts en línea de Next no llevan `>` dentro del atributo ni anidan <script>.
  const inline = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g;
  for (const file of htmlFiles(outDir)) {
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

export function writeHeaderFiles(outDir, { connect }) {
  const csp = buildContentSecurityPolicy(inlineScriptHashes(outDir), { connect });
  const all = { "Content-Security-Policy": csp, ...STATIC_HEADERS };
  const immutable = { "Cache-Control": "public, max-age=31536000, immutable" };
  // El service worker y el HTML nunca se cachean "para siempre": una versión vieja quedaría pegada.
  const revalidate = { "Cache-Control": "no-cache" };

  const rules = [
    ["/*", all],
    ["/_next/static/*", immutable],
    ["/sw.js", revalidate],
  ];

  const plain = rules.map(([path, headers]) => `${path}\n${Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join("\n")}`).join("\n\n");
  const amplify = [
    "customHeaders:",
    ...rules.flatMap(([path, headers]) => [
      `  - pattern: '${path.replace("/*", "**")}'`,
      "    headers:",
      ...Object.entries(headers).flatMap(([k, v]) => [`      - key: '${k}'`, `        value: '${v.replaceAll("'", "''")}'`]),
    ]),
  ].join("\n");

  writeFileSync(join(outDir, "_headers"), `${plain}\n`);
  writeFileSync(join(outDir, "customHttp.yml"), `${amplify}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const connect = [process.env.NEXT_PUBLIC_API_URL, process.env.NEXT_PUBLIC_OIDC_ISSUER].filter(Boolean);
  writeHeaderFiles("out", { connect });
}
