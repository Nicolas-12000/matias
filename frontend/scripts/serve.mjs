// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sirve `out/` con las mismas cabeceras de seguridad que producción: así las pruebas E2E prueban también el CSP.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = join(import.meta.dirname, "../out");
const port = Number(process.env.PORT ?? 4173);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".png": "image/png", ".woff2": "font/woff2", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
// Se leen en cada petición: tras otro build, los hashes viejos bloquearían los scripts nuevos.
const readHeaders = () => Object.fromEntries(
  readFileSync(join(root, "_headers"), "utf8").split("\n\n")[0].split("\n").slice(1).filter(Boolean)
    .map((line) => line.trim().split(/:\s(.*)/s).slice(0, 2)),
);
const isFile = (path) => existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname)).replace(/\/$/, "");
  const file = [path || "/index.html", `${path}.html`].map((p) => join(root, p)).find((p) => p.startsWith(root) && isFile(p));
  response.writeHead(file ? 200 : 404, { ...readHeaders(), "Content-Type": TYPES[extname(file ?? "404.html")] ?? "application/octet-stream" });
  createReadStream(file ?? join(root, "404.html")).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
