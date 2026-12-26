// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase, writeEntity, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, expect, it } from "vitest";
import { setWeighInReminder, skipWeighIn, weighInDue } from "./weigh-in";

let db: MatiasDatabase;
beforeEach(() => { db = openDatabase(`matias-${newId()}`, { queueOperations: false }); });
afterEach(() => db.delete());

it("is due with no weigh-in, or when the last one is a week old", async () => {
  expect(await weighInDue(db, "2026-12-23")).toEqual({ latest: null });
  await writeEntity(db, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: { localDate: "2026-12-16", weightKg: 80 }, now: "2026-12-16T12:00:00.000Z" });
  expect(await weighInDue(db, "2026-12-22")).toBeNull();
  expect(await weighInDue(db, "2026-12-23")).toEqual({ latest: 80 });
});

it("waits a week after skipping it, and stays quiet while it is off", async () => {
  await skipWeighIn(db, "2026-12-23");
  expect(await weighInDue(db, "2026-12-29")).toBeNull();
  expect(await weighInDue(db, "2026-12-30")).toEqual({ latest: null });
  await setWeighInReminder(db, false);
  expect(await weighInDue(db, "2027-03-01")).toBeNull();
  await setWeighInReminder(db, true);
  expect(await weighInDue(db, "2027-03-01")).not.toBeNull();
});
