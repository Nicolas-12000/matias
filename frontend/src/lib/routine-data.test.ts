// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, writeEntity, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { activateRoutine, addExercise, copyDay, createFromStarter, createRoutine, duplicateRoutine, listRoutines, loadRoutine, matchesSearch, movePlan, removeRoutine, savePlans, updateDay, updateRoutine } from "./routine-data";
import catalog from "@/data/catalog.json";
import starters from "@/data/starter-routines.json";
import { deleteExercise, exerciseUse, findExercises, saveExercise, type ExerciseInput } from "./exercise-data";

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

  it("a ready-made routine comes whole and in use, once even with a double tap (REQ-ROUTINE-16)", async () => {
    await db.table("exercise").bulkPut(catalog);
    for (const starter of starters) {
      await db.table("routine").clear();
      await Promise.all([createFromStarter(db, starter), createFromStarter(db, starter)]);
      const routine = (await loadRoutine(db))!;
      expect(await db.table("routine").count()).toBe(1);
      expect(routine.days.map((d) => [d.title, d.kind, d.items.length])).toEqual(starter.days.map((d) => [d.title, d.title ? "WORKOUT" : "REST", d.exercises.length]));
      expect(routine.days[0]!.items[0]!.plan).toMatchObject({ warmupEnabled: true, warmupSets: null, setScheme: "STRAIGHT", position: 0 });
    }
  });

  it("adding the same exercise twice keeps one", async () => {
    const { day, ids } = await withTwoExercises();
    await addExercise(db, day.id, { id: ids[0]!, measure: "REPS" });
    expect(await order()).toEqual(ids);
  });

  it("saving an edited exercise changes only the days it says, each with its own values", async () => {
    const { day, ids: [id] } = await withTwoExercises();
    const { days } = (await loadRoutine(db))!;
    const other = days.find((d) => d.kind === "WORKOUT" && d.id !== day.id)!;
    const exercise = { id: id!, measure: "REPS" as const };
    const planIn = async (dayId: string) => (await loadRoutine(db))!.days.find((d) => d.id === dayId)!.items.find((i) => i.exercise.id === id)?.plan;
    const own = (await planIn(day.id))!;
    await savePlans(db, days, exercise, [day.id, other.id], { [other.id]: { ...own, sets: 5, restSeconds: 45 } });
    expect((await planIn(day.id))!.sets).toBe(3);
    expect(await planIn(other.id)).toMatchObject({ sets: 5, restSeconds: 45, position: 0, routineDayId: other.id });
    await savePlans(db, days, exercise, [day.id], { [day.id]: { ...own, sets: 4 } });
    expect([(await planIn(day.id))!.sets, await planIn(other.id)]).toEqual([4, undefined]);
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

describe("editing a catalog exercise", () => {
  const catalog = { ...press("Press del catálogo"), id: newId() };
  const now = "2026-12-20T10:00:00.000Z";
  async function withHistory() {
    await db.table("exercise").add({
      id: catalog.id, scope: "GLOBAL", name: catalog.name, equipmentType: "MACHINE", measure: "REPS", laterality: "BILATERAL", loadDirection: "ASSISTED", bodyweightFactor: 1,
      defaultIncrement: null, archivedAt: null, muscles: [{ muscle: "CHEST", role: "PRIMARY" }],
    });
    await createRoutine(db, "Mi rutina", new Set([1]));
    await addExercise(db, (await loadRoutine(db))!.days[0]!.id, { id: catalog.id, measure: "REPS" }, { sets: 5, warmupEnabled: false });
    const sessionId = newId();
    for (const setNumber of [1, 2]) {
      await writeEntity(db, { opId: newId(), entity: "setEntry", entityId: newId(), now, data: { sessionId, exerciseId: catalog.id, setNumber, side: null, weight: 40, unit: "LB", reps: 10, durationSeconds: null, performedAt: now, isWarmup: false } });
    }
    await writeEntity(db, { opId: newId(), entity: "exerciseSettings", entityId: newId(), now, data: { exerciseId: catalog.id, gymId: null, unit: "LB", increment: 5, barWeight: null } });
  }

  it("makes an own version that keeps the plan, the sets and the settings, once", async () => {
    await withHistory();
    const id = newId();
    await saveExercise(db, id, { ...press("Mi press"), equipmentType: "CABLE" }, catalog.id);
    await saveExercise(db, id, press("Mi press"), catalog.id);
    // Con series guardadas, equipo y medida siguen siendo los del catálogo, igual que la dirección de la carga.
    expect(await db.table("exercise").get(id)).toMatchObject({ scope: "PERSONAL", name: "Mi press", equipmentType: "MACHINE", loadDirection: "ASSISTED", bodyweightFactor: 1 });
    expect(await db.table("exercise").get(catalog.id)).toMatchObject({ scope: "GLOBAL", name: "Press del catálogo" });
    expect((await loadRoutine(db))!.days[0]!.items).toMatchObject([{ plan: { exerciseId: id, sets: 5, warmupEnabled: false } }]);
    expect(await db.table("setEntry").toArray()).toMatchObject([{ exerciseId: id, weight: 40, unit: "LB", performedAt: now }, { exerciseId: id }]);
    expect(await db.table("exerciseSettings").toArray()).toMatchObject([{ exerciseId: id, unit: "LB", increment: 5 }]);
  });

  it("queues the version first and moves each set in place: nothing is deleted", async () => {
    db.queueOperations = true;
    await withHistory();
    await db.outbox.clear();
    const id = newId();
    const sets = await db.table("setEntry").toCollection().primaryKeys();
    await saveExercise(db, id, press("Mi press"), catalog.id);
    const queued = await db.outbox.orderBy("seq").toArray();
    expect(queued[0]).toMatchObject({ entity: "personalExercise", entityId: id });
    expect(queued.map((op) => op.action)).toEqual(Array(5).fill("UPSERT"));
    expect(queued.filter((op) => op.entity === "setEntry").map((op) => op.entityId).sort()).toEqual([...sets].sort());
  });

  it("the library shows the version instead of the catalog exercise while they share name and equipment", async () => {
    await withHistory();
    const id = newId();
    await saveExercise(db, id, press("Press del catálogo"), catalog.id);
    const all = await db.table("exercise").toArray();
    expect(findExercises(all, "").map((e) => e.id)).toEqual([id]);
    await saveExercise(db, id, press("Mi press"));
    expect(findExercises(await db.table("exercise").toArray(), "")).toHaveLength(2);
  });
});

describe("several routines", () => {
  const names = async () => (await listRoutines(db)).map((r) => `${r.name}${r.isActive ? "*" : ""}`);

  it("a new routine becomes the only active one", async () => {
    await createRoutine(db, "A", new Set([1]));
    await createRoutine(db, "B", new Set([2]), { another: true });
    expect(await names()).toEqual(["B*", "A"]);
    expect((await loadRoutine(db))!.name).toBe("B");
    expect(await activateRoutine(db, (await listRoutines(db))[1]!.id)).toBe(true);
    expect(await names()).toEqual(["A*", "B"]);
  });

  it("does not switch with a workout open", async () => {
    await createRoutine(db, "A", new Set([1]));
    await db.table("workoutSession").add({ id: newId(), status: "IN_PROGRESS" });
    expect(await createRoutine(db, "B", new Set([2]), { another: true })).toBe(false);
    expect(await duplicateRoutine(db, (await listRoutines(db))[0]!.id, "Copia")).toBe(true);
    expect(await activateRoutine(db, (await listRoutines(db))[1]!.id)).toBe(false);
    expect(await names()).toEqual(["A*", "Copia"]);
  });

  it("renaming and publishing keep the rest", async () => {
    await createRoutine(db, "A", new Set([1]));
    const [{ id }] = (await listRoutines(db)) as unknown as [{ id: string }];
    await updateRoutine(db, id, { visibility: "PUBLIC" });
    await updateRoutine(db, id, { name: "Torso" });
    expect(await db.table("routine").get(id)).toMatchObject({ name: "Torso", visibility: "PUBLIC", isActive: true, copiedFromId: null });
  });

  it("duplicating copies days and plans with new ids, private and inactive", async () => {
    const { ids } = await withTwoExercises();
    const source = (await listRoutines(db))[0]!;
    await duplicateRoutine(db, source.id, "Copia");
    expect(await names()).toEqual(["Mi rutina*", "Copia"]);
    await activateRoutine(db, (await listRoutines(db))[1]!.id);
    expect(await order()).toEqual(ids);
    expect(await db.table("routineExercise").count()).toBe(4);
  });

  it("deletes only an inactive routine, and its plans stop holding exercises", async () => {
    const { ids } = await withTwoExercises();
    const first = (await listRoutines(db))[0]!;
    await removeRoutine(db, first.id);
    expect(await names()).toEqual(["Mi rutina*"]);
    await createRoutine(db, "B", new Set([1]), { another: true });
    await removeRoutine(db, first.id);
    expect(await names()).toEqual(["B*"]);
    expect((await exerciseUse(db, ids[0]!)).dayIds).toEqual([]);
  });
});
