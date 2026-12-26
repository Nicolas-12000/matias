// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, expect, it } from "vitest";
import { lastChange } from "./last-change";

let db: MatiasDatabase;
beforeEach(() => { db = openDatabase(`matias-${newId()}`); });
afterEach(() => db.delete());

it("names who changed the routine last, once a coach has changed it", async () => {
  await db.table("routine").put({ id: "r", clientUpdatedAt: "2026-12-20T10:00:01.000Z" });
  expect(await lastChange(db)).toBeNull();
  await db.meta.put({ key: "coachChange", value: { name: "Caro", at: "2026-12-20T10:00:00.000Z" } });
  expect(await lastChange(db)).toMatchObject({ name: "Caro", own: false });
  await db.table("routineDay").put({ id: "d", routineId: "r", clientUpdatedAt: "2026-12-21T08:00:00.000Z" });
  expect(await lastChange(db)).toMatchObject({ own: true, at: "2026-12-21T08:00:00.000Z" });
});
