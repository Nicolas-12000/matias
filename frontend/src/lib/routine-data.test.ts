// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addExercise, copyDay, createRoutine, loadRoutine, matchesSearch, movePlan, updateDay } from "./routine-data";
import { deleteExercise, saveExercise, type ExerciseInput } from "./exercise-data";

let db: MatiasDatabase;
beforeEach(() => { db = openDatabase(`matias-${newId()}`, { queueOperations: false }); });
afterEach(() => db.delete());

const press = (name: string): ExerciseInput => ({ name, equipmentType: "MACHINE", measure: "REPS", laterality: "BILATERAL", muscle: "CHEST", helpers: ["TRICEPS"] });

async function withTwoExercises() {
  await createRoutine(db, "Mi rutina", new Set([1, 3]));
  const day = (await loadRoutine(db))!.days[0]!;
  const ids = [newId(), newId()];
  for (const id of ids) {
    await saveExercise(db, id, press(`Ejercicio ${id}`));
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

describe("copying a day", () => {
  it("fills an empty day once, even with a double tap, and never one with exercises", async () => {
    await withTwoExercises();
    const [monday, , wednesday] = (await loadRoutine(db))!.days;
    await Promise.all([copyDay(db, monday!, wednesday!), copyDay(db, monday!, wednesday!)]);
    const days = (await loadRoutine(db))!.days;
    expect(days[2]!.items.map((i) => i.exercise.id)).toEqual(await order());
    await copyDay(db, days[2]!, days[0]!);
    expect(await order()).toHaveLength(2);
  });
});

describe("own exercises", () => {
  it("keeps what logged sets depend on, and is not deleted while in use", async () => {
    const { ids } = await withTwoExercises();
    const id = ids[0]!;
    await deleteExercise(db, id);
    expect(await db.table("exercise").get(id)).toBeDefined();
    await db.table("setEntry").put({ id: newId(), exerciseId: id, performedAt: "2026-12-01T00:00:00.000Z" });
    await saveExercise(db, id, { ...press("Otro"), equipmentType: "BARBELL", measure: "SECONDS", muscle: "BACK" });
    expect(await db.table("exercise").get(id)).toMatchObject({ name: "Otro", equipmentType: "MACHINE", measure: "REPS", muscles: [{ muscle: "BACK", role: "PRIMARY" }, { muscle: "TRICEPS", role: "SECONDARY" }] });
    const unused = newId();
    await saveExercise(db, unused, press("Sin uso"));
    await deleteExercise(db, unused);
    expect(await db.table("exercise").get(unused)).toBeUndefined();
  });

  it("a global exercise is never overwritten", async () => {
    await db.table("exercise").put({ id: "g", scope: "GLOBAL", name: "Global" });
    await saveExercise(db, "g", press("Mío"));
    expect(await db.table("exercise").get("g")).toMatchObject({ name: "Global" });
  });
});
