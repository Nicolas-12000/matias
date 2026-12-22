// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import Dexie from "dexie";
import { afterEach, beforeEach, expect, it } from "vitest";
import { GENERIC, reminderText } from "./reminder-text";
import { setWeighInReminder } from "./weigh-in";

const WEDNESDAY = new Date("2026-12-23T06:00:00");
let db: MatiasDatabase;
beforeEach(async () => { db = openDatabase(`matias-${newId()}`, { queueOperations: false }); await setWeighInReminder(db, false); });
afterEach(() => db.delete());

async function plan(kind: "WORKOUT" | "REST", title: string | null) {
  await db.table("routine").put({ id: "r", isActive: true });
  await db.table("routineDay").put({ id: "d", routineId: "r", dayOfWeek: 3, kind, title });
}

it("says what is planned today, or a generic text without data", async () => {
  expect(await reminderText(db, WEDNESDAY)).toEqual(GENERIC);
  await plan("WORKOUT", "Lower B");
  expect((await reminderText(db, WEDNESDAY)).title).toBe("Hoy toca Lower B");
  await plan("WORKOUT", null);
  expect((await reminderText(db, WEDNESDAY)).title).toBe("Hoy toca entrenar");
  await plan("REST", null);
  expect((await reminderText(db, WEDNESDAY)).title).toBe("Hoy descansas");
});

it("adds the weigh-in when it is due, also opened without the schema like the service worker does", async () => {
  await plan("REST", null);
  await setWeighInReminder(db, true);
  db.close();
  const bare = await new Dexie(db.name).open();
  expect((await reminderText(bare, WEDNESDAY)).body).toContain("pesarte");
  bare.close();
});
