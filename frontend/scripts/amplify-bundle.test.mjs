// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { writeAmplifyBundle } from "./amplify-bundle.mjs";
import { securityHeaders } from "./security-headers.mjs";

function bundle() {
  const out = mkdtempSync(join(tmpdir(), "amplify-"));
  mkdirSync(join(out, "app"));
  for (const file of ["index.html", "404.html", "app.html", "app/progress.html"]) writeFileSync(join(out, file), `<script>self.a="${file}"</script>`);
  for (const file of ["sw.js", "_headers"]) writeFileSync(join(out, file), "x");
  const dir = join(out, "..", `${out.split("/").at(-1)}-bundle`);
  after(() => [out, dir].forEach((path) => rmSync(path, { recursive: true })));
  writeAmplifyBundle(out, dir, ["https://api.example.org"]);
  return { out, dir, routes: JSON.parse(readFileSync(join(dir, "deployment-manifest.json"), "utf8")).routes };
}

/** La primera ruta que responde, sin contar las que solo suman cabeceras. */
const serving = (routes, path) => routes.find((route) => route.target.kind !== "headers" && new RegExp(route.source).test(path));

test("each page carries the policy for its own scripts, by its clean URL and by its file name", () => {
  const { out, routes } = bundle();
  const headers = (file) => securityHeaders([join(out, file)], ["https://api.example.org"]);
  assert.deepEqual(serving(routes, "/app/progress").headers, headers("app/progress.html"));
  assert.deepEqual(serving(routes, "/app/progress.html").headers, headers("app/progress.html"));
  assert.deepEqual(serving(routes, "/index.html").headers, headers("index.html"));
  assert.deepEqual(serving(routes, "/nope").headers, headers("404.html"));
  assert.notDeepEqual(headers("app.html"), headers("app/progress.html"));
});

test("everything else, like the service worker, carries the policy too", () => {
  const { routes } = bundle();
  assert.equal(routes[0].target.kind, "headers");
  assert.match("/sw.js", new RegExp(routes[0].source));
  assert.match(routes[0].headers["Content-Security-Policy"], /connect-src 'self' https:\/\/api\.example\.org/);
});

test("clean URLs reach their page and unknown ones the 404 page", () => {
  const { routes } = bundle();
  assert.equal(serving(routes, "/").target.targetUri, "/index.html");
  assert.equal(serving(routes, "/app").target.targetUri, "/app.html");
  assert.equal(serving(routes, "/app/progress/").target.targetUri, "/app/progress.html");
  assert.deepEqual([serving(routes, "/nope").target.targetUri, serving(routes, "/nope").statusCode], ["/404.html", 404]);
});

test("only the hashed build files are cached, and the headers file is not published", () => {
  const { dir, routes } = bundle();
  assert.match(serving(routes, "/_next/static/a.js").target.cacheControl, /immutable/);
  assert.equal(serving(routes, "/sw.js").target.cacheControl, "no-cache");
  assert.equal(serving(routes, "/app").target.cacheControl, "no-cache");
  assert.ok(existsSync(join(dir, "static", "sw.js")));
  assert.ok(!existsSync(join(dir, "static", "_headers")));
});
