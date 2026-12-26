// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Sirve `.amplify/` con las rutas y cabeceras de su manifiesto: así las pruebas E2E prueban lo que se publica, también el CSP.
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const bundle = join(import.meta.dirname, "../.amplify");
const root = join(bundle, "static");
const port = Number(process.env.PORT ?? 4173);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".png": "image/png", ".woff2": "font/woff2", ".xml": "application/xml", ".webmanifest": "application/manifest+json" };
// Se lee en cada petición: tras otro build, los hashes viejos bloquearían los scripts nuevos.
const readRoutes = () => JSON.parse(readFileSync(join(bundle, "deployment-manifest.json"), "utf8")).routes;
const isFile = (path) => path.startsWith(root) && existsSync(path) && statSync(path).isFile();

createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://localhost").pathname));
  const matching = readRoutes().filter((route) => new RegExp(route.source).test(path));
  const route = matching.find(({ target }) => target.kind !== "headers");
  const file = join(root, route.target.targetUri ?? path);
  const headers = Object.assign({}, ...matching.filter(({ target }) => target.kind === "headers").map((rule) => rule.headers), route.headers);
  if (!isFile(file)) return void response.writeHead(404, headers).end();
  response.writeHead(route.statusCode ?? 200, { ...headers, "Cache-Control": route.target.cacheControl, "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(response);
}).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
