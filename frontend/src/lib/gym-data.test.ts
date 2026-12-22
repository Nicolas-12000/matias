// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createGym, loadGym, rackOf, rackStepOf, setGymUnit, updateEquipment } from "./gym-data";

let db: MatiasDatabase;
beforeEach(() => { db = openDatabase(`matias-${newId()}`, { queueOperations: false }); });
afterEach(() => db.delete());

it("shows typical values without writing anything", async () => {
  expect(await loadGym(db)).toMatchObject({ gym: null, unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20], rack: [] });
  expect(await db.table("gym").count()).toBe(0);
});

it("two quick plate changes keep both and create one gym", async () => {
  const add = (plate: number) => updateEquipment(db, "BARBELL", (v) => ({ plates: [...v.plates, plate] }));
  await Promise.all([add(25), add(1.25)]);
  expect((await loadGym(db)).plates).toEqual([2.5, 5, 10, 15, 20, 25, 1.25]);
  expect(await db.table("gym").count()).toBe(1);
});

it("each unit keeps its own equipment", async () => {
  await updateEquipment(db, "BARBELL", () => ({ barWeight: 15 }));
  await setGymUnit(db, "LB");
  expect(await loadGym(db)).toMatchObject({ unit: "LB", barWeight: 45 });
  await setGymUnit(db, "KG");
  expect(await loadGym(db)).toMatchObject({ unit: "KG", barWeight: 15 });
});

it("a new gym becomes the current one and keeps «Mi gimnasio» as default", async () => {
  await createGym(db, "Hotel");
  const view = await loadGym(db);
  expect(view.gym).toMatchObject({ name: "Hotel", isDefault: false });
  expect(view.gyms.map((g) => g.isDefault)).toEqual([true, false]);
});

it("recognizes the step of a generated rack", () => {
  expect(rackStepOf(rackOf(2.5, "KG"), "KG")).toBe(2.5);
  expect(rackStepOf([8, 10, 14], "KG")).toBeNull();
  expect(Math.max(...rackOf(5, "LB"))).toBe(100);
});
