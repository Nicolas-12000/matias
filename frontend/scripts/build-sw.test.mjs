// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { buildServiceWorker } from "./build-sw.mjs";

test("precaches the static build and keeps the API and login out of any cache", async () => {
  const out = mkdtempSync(join(tmpdir(), "sw-"));
  after(() => rmSync(out, { recursive: true }));
  mkdirSync(join(out, "_next", "static"), { recursive: true });
  mkdirSync(join(out, "_next", "static", "media"));
  writeFileSync(join(out, "index.html"), '<script src="/_next/static/old.js" integrity="x" noModule=""></script>');
  writeFileSync(join(out, "_next", "static", "old.js"), "polyfills");
  mkdirSync(join(out, "brand"));
  writeFileSync(join(out, "brand", "share.png"), "x");
  writeFileSync(join(out, "_next", "static", "media", "a-s.p.1.woff2"), "latin");
  writeFileSync(join(out, "_next", "static", "media", "b-s.2.woff2"), "cyrillic");
  writeFileSync(join(out, "_next", "static", "app.js"), "console.log(1)");
  writeFileSync(join(out, "_headers"), "x");

  const { count } = await buildServiceWorker(out);
  const sw = readFileSync(join(out, "sw.js"), "utf8");

  assert.equal(count, 3);
  assert.match(sw, /a-s\.p\.1\.woff2/);
  assert.doesNotMatch(sw, /old\.js|share\.png|b-s\.2/);
  assert.match(sw, /index\.html/);
  assert.match(sw, /_next\/static\/app\.js/);
  // Con huella en el nombre no lleva revisión: al instalar se aprovecha lo que la página ya bajó.
  assert.match(sw, /"_next\/static\/app\.js","revision":null/);
  assert.doesNotMatch(sw, /"url":"\/?_headers"|url:"_headers"/);
  assert.match(sw, /\/v1\//);
  assert.match(sw, /\/oidc\//);
  assert.match(sw, /SKIP_WAITING/);
});
