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
  expect(await reminderText(db, WEDNESDAY)).toMatchObject({ title: "Hoy descansas", icon: "/brand/notice-rest.png" });
});

it("says the same all day and something else the next one", async () => {
  await plan("WORKOUT", "Lower B");
  await db.table("routineDay").put({ id: "d2", routineId: "r", dayOfWeek: 4, kind: "WORKOUT", title: "Upper B" });
  const { body } = await reminderText(db, WEDNESDAY);
  expect((await reminderText(db, new Date("2026-12-23T22:00:00"))).body).toBe(body);
  expect((await reminderText(db, new Date("2026-12-24T06:00:00"))).body).not.toBe(body);
});

it("adds the weigh-in when it is due, also opened without the schema like the service worker does", async () => {
  await plan("REST", null);
  await setWeighInReminder(db, true);
  db.close();
  const bare = await new Dexie(db.name).open();
  expect(await reminderText(bare, WEDNESDAY)).toMatchObject({ title: "Matías te trajo la báscula", body: expect.stringMatching(/^Hoy descansas\..*pesarte/), icon: "/brand/notice-weigh-in.png" });
  bare.close();
});

it("does not send to train on a paused day, and a paused rest day stays a rest day", async () => {
  await db.table("pausePeriod").put({ id: "p", startsOn: "2026-12-23", endsOn: "2026-12-23" });
  await plan("WORKOUT", "Lower B");
  expect(await reminderText(db, WEDNESDAY)).toMatchObject({ title: "Hoy estás en pausa", icon: "/brand/notice-rest.png" });
  await plan("REST", null);
  expect((await reminderText(db, WEDNESDAY)).title).toBe("Hoy descansas");
});
