// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addExercise, createPersonalExercise, createRoutine, loadRoutine, matchesSearch, movePlan, updateDay } from "./routine-data";

let db: MatiasDatabase;
beforeEach(() => { db = openDatabase(`matias-${newId()}`, { queueOperations: false }); });
afterEach(() => db.delete());

async function withTwoExercises() {
  await createRoutine(db, "Mi rutina", new Set([1, 3]));
  const day = (await loadRoutine(db))!.days[0]!;
  const ids = [newId(), newId()];
  for (const id of ids) {
    await createPersonalExercise(db, { id, name: `Ejercicio ${id}`, equipmentType: "MACHINE", muscle: "CHEST" });
    await addExercise(db, day.id, { id, measure: "REPS" });
  }
  return { day, ids };
}
const order = async () => (await loadRoutine(db))!.days[0]!.items.map((i) => i.exercise.id);

describe("routine", () => {
  it("creates seven days once, even with a double tap", async () => {
    await Promise.all([createRoutine(db, "A", new Set([1])), createRoutine(db, "A", new Set([1]))]);
    const routine = await loadRoutine(db);
    expect(await db.table("routine").count()).toBe(1);
    expect(routine!.days.map((d) => d.kind)).toEqual(["WORKOUT", ...Array(6).fill("REST")]);
  });

  it("adding the same exercise twice keeps one", async () => {
    const { day, ids } = await withTwoExercises();
    await addExercise(db, day.id, { id: ids[0]!, measure: "REPS" });
    expect(await order()).toEqual(ids);
  });

  it("moving swaps neighbors and ignores the edges", async () => {
    const { ids } = await withTwoExercises();
    await movePlan(db, (await loadRoutine(db))!.days[0]!.items, 0, 1);
    expect(await order()).toEqual([...ids].reverse());
    await movePlan(db, (await loadRoutine(db))!.days[0]!.items, 0, -1);
    expect(await order()).toEqual([...ids].reverse());
  });

  it("a day turned into rest keeps its exercises", async () => {
    const { day } = await withTwoExercises();
    await updateDay(db, day, { kind: "REST" });
    expect((await loadRoutine(db))!.days[0]).toMatchObject({ kind: "REST", items: [{}, {}] });
  });
});

it("search ignores accents and word order", () => {
  expect(matchesSearch("Remo en máquina", "maquina remo")).toBe(true);
  expect(matchesSearch("Remo en máquina", "press")).toBe(false);
  expect(matchesSearch("Remo en máquina", "")).toBe(true);
});
