// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { catalogJson, readCatalog, readStarters, startersJson } from "./build-catalog.mjs";
import { tokensStylesheet } from "./build-tokens.mjs";

test("tokens.css is up to date with packages/design-tokens (run `pnpm tokens`)", async () => {
  assert.equal(readFileSync("src/app/tokens.css", "utf8"), await tokensStylesheet());
});

test("catalog.json is up to date with the API seed (run `pnpm catalog`)", () => {
  assert.equal(readFileSync("src/data/catalog.json", "utf8"), catalogJson());
});

test("starter-routines.json is up to date with the API seed and only uses the catalog (run `pnpm catalog`)", () => {
  assert.equal(readFileSync("src/data/starter-routines.json", "utf8"), startersJson());
  const known = new Set(readCatalog().map((e) => e.id));
  const starters = readStarters();
  assert.deepEqual(starters.map((r) => r.days.filter((d) => d.title).length), [6, 4]);
  for (const { days } of starters) {
    assert.equal(days.length, 7);
    for (const day of days) assert.ok(day.exercises.every((e) => known.has(e.exerciseId)) && day.exercises.length > 0 === (day.title !== null));
  }
});

test("every catalog exercise has a name and a primary muscle", () => {
  const catalog = readCatalog();
  assert.ok(catalog.length >= 40, `only ${catalog.length} exercises`);
  for (const e of catalog) {
    assert.ok(e.id && e.name, JSON.stringify(e));
    assert.ok(e.muscles.some((m) => m.role === "PRIMARY"), e.name);
  }
});
