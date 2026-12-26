// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, expect, it } from "vitest";
import { openDatabase, type MatiasDatabase } from "./db";
import { newId } from "./ids";
import { deleteEntity, removeApplied, takeBatch, writeEntity } from "./store";

const now = "2026-12-01T10:00:00.000Z";
const routine = newId();
const day = newId();
let db: MatiasDatabase;
const name = (value: string) => writeEntity(db, { opId: newId(), entity: "routine", entityId: routine, now, data: { name: value, visibility: "PRIVATE", copiedFromId: null, isActive: true } });
const title = (value: string) => writeEntity(db, { opId: newId(), entity: "routineDay", entityId: day, now, data: { routineId: routine, dayOfWeek: 1, kind: "WORKOUT", title: value } });
beforeEach(() => { db = openDatabase(`merge-${newId()}`); });

it("sends one operation with the last state, still before the days of the routine", async () => {
  await name("A");
  await title("Upper");
  await name("B");
  await name("C");
  const queued = await takeBatch(db, 100);
  expect(queued.map((op) => [op.entity, (op.payload as { name?: string; title?: string }).name ?? (op.payload as { title: string }).title])).toEqual([["routine", "C"], ["routineDay", "Upper"]]);
});

it("an edit made while the previous one travels is not lost when that one is confirmed", async () => {
  await name("A");
  const travelling = await takeBatch(db, 100);
  await name("B");
  await removeApplied(db, travelling.map((op) => op.opId));
  expect((await takeBatch(db, 100)).map((op) => op.payload)).toMatchObject([{ name: "B" }]);
});

it("never merges with a deletion", async () => {
  await name("A");
  await deleteEntity(db, { opId: newId(), entity: "routine", entityId: routine, now });
  await name("B");
  expect((await takeBatch(db, 100)).map((op) => op.action)).toEqual(["UPSERT", "DELETE", "UPSERT"]);
});
