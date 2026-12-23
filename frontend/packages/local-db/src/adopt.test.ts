// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, describe, expect, it } from "vitest";
import { adoptDemoData } from "./adopt";
import { openDatabase, type MatiasDatabase } from "./db";
import { newId } from "./ids";
import { applyPullPage } from "./pull";
import { readSettings, saveSettings } from "./settings";
import { takeBatch, writeEntity } from "./store";

const T1 = "2026-12-01T10:00:00.000Z";
const T2 = "2026-12-10T10:00:00.000Z";

let demo: MatiasDatabase;
let user: MatiasDatabase;
beforeEach(() => {
  demo = openDatabase(`demo-${newId()}`, { queueOperations: false });
  user = openDatabase(`user-${newId()}`);
});

const routine = (name: string) => ({ name, visibility: "PRIVATE", copiedFromId: null, isActive: true });
const day = (routineId: string) => ({ routineId, dayOfWeek: 1, kind: "WORKOUT", title: "Upper" });
const weight = (localDate: string, weightKg: number) => ({ localDate, weightKg });

describe("adoptDemoData", () => {
  it("moves every demo row into the account and queues it, parents before children", async () => {
    const r = newId();
    const d = newId();
    await writeEntity(demo, { opId: newId(), entity: "workoutSession", entityId: newId(), now: T1,
      data: { routineDayId: d, localDate: "2026-12-01", startedAt: T1, finishedAt: null, gymId: null, status: "IN_PROGRESS", incompleteReason: null } });
    await writeEntity(demo, { opId: newId(), entity: "routineDay", entityId: d, data: day(r), now: T1 });
    await writeEntity(demo, { opId: newId(), entity: "routine", entityId: r, data: routine("Mi rutina"), now: T1 });

    const adopted = await adoptDemoData(demo, user, newId);
    const queued = await takeBatch(user, 100);

    expect(adopted).toBe(3);
    expect(queued.map((op) => op.entity)).toEqual(["routine", "routineDay", "workoutSession"]);
    expect(await user.table("routine").get(r)).toMatchObject({ name: "Mi rutina" });
  });

  it("keeps the original timestamp so the server resolves conflicts by when it really happened", async () => {
    const id = newId();
    await writeEntity(demo, { opId: newId(), entity: "weightGoal", entityId: id, data: { targetKg: 70 }, now: T1 });
    await adoptDemoData(demo, user, newId);
    expect((await takeBatch(user, 100))[0]?.clientUpdatedAt).toBe(T1);
  });

  it("merge: the same day weighed in both places keeps the most recent value and one row", async () => {
    await applyPullPage(user, { changes: [{ entity: "bodyWeightEntry", id: newId(), updatedAt: T2, deleted: false, data: weight("2026-12-05", 79) }], nextCursor: "c", hasMore: false });
    await writeEntity(demo, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: weight("2026-12-05", 81), now: T1 });

    await adoptDemoData(demo, user, newId);

    const rows = await user.table("bodyWeightEntry").toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ weightKg: 79 });
    expect(await takeBatch(user, 100)).toHaveLength(0);
  });

  it("merge: a newer demo value wins over an older account value", async () => {
    await applyPullPage(user, { changes: [{ entity: "bodyWeightEntry", id: newId(), updatedAt: T1, deleted: false, data: weight("2026-12-05", 79) }], nextCursor: "c", hasMore: false });
    await writeEntity(demo, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: weight("2026-12-05", 81), now: T2 });

    await adoptDemoData(demo, user, newId);

    expect((await user.table("bodyWeightEntry").toArray())[0]).toMatchObject({ weightKg: 81 });
    expect(await takeBatch(user, 100)).toHaveLength(1);
  });

  it("merge: two different routines coexist", async () => {
    await applyPullPage(user, { changes: [{ entity: "routine", id: newId(), updatedAt: T1, deleted: false, data: routine("Del servidor") }], nextCursor: "c", hasMore: false });
    await writeEntity(demo, { opId: newId(), entity: "routine", entityId: newId(), data: routine("De la demo"), now: T1 });

    await adoptDemoData(demo, user, newId);

    expect(await user.table("routine").count()).toBe(2);
  });

  it("an adopted routine arrives inactive when the account already has an active one", async () => {
    await applyPullPage(user, { changes: [{ entity: "routine", id: newId(), updatedAt: T1, deleted: false, data: routine("Activa") }], nextCursor: "c", hasMore: false });
    const demoId = newId();
    await writeEntity(demo, { opId: newId(), entity: "routine", entityId: demoId, data: routine("De la demo"), now: T1 });

    await adoptDemoData(demo, user, newId);

    expect(await user.table("routine").get(demoId)).toMatchObject({ isActive: false });
    const [op] = await takeBatch(user, 100);
    expect(op?.payload).toMatchObject({ isActive: false });
  });

  it("an adopted routine stays active when the account has none", async () => {
    const demoId = newId();
    await writeEntity(demo, { opId: newId(), entity: "routine", entityId: demoId, data: routine("De la demo"), now: T1 });
    await adoptDemoData(demo, user, newId);
    expect(await user.table("routine").get(demoId)).toMatchObject({ isActive: true });
  });

  it("running it twice does not duplicate anything", async () => {
    await writeEntity(demo, { opId: newId(), entity: "routine", entityId: newId(), data: routine("Una"), now: T1 });
    await adoptDemoData(demo, user, newId);
    await adoptDemoData(demo, user, newId);
    expect(await user.table("routine").count()).toBe(1);
  });

  it("skips the global catalog: it comes from the server, never from the demo", async () => {
    await demo.table("exercise").put({ id: newId(), clientUpdatedAt: T1, scope: "GLOBAL", name: "Press" });
    expect(await adoptDemoData(demo, user, newId)).toBe(0);
  });
});

describe("push payloads", () => {
  it("omit the fields the server rejects as unknown", async () => {
    await writeEntity(user, { opId: newId(), entity: "routine", entityId: newId(), data: routine("R"), now: T1 });
    await writeEntity(user, { opId: newId(), entity: "personalExercise", entityId: newId(), now: T1, data: {
      scope: "PERSONAL", name: "Mi ejercicio", equipmentType: "MACHINE", measure: "REPS", loadDirection: "ADDED",
      laterality: "BILATERAL", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [] } });
    const [routineOp, exerciseOp] = await takeBatch(user, 100);
    expect(routineOp?.payload).not.toHaveProperty("copiedFromId");
    expect(exerciseOp?.payload).not.toHaveProperty("scope");
    expect(exerciseOp?.payload).not.toHaveProperty("archivedAt");
    expect(exerciseOp?.payload).toHaveProperty("name", "Mi ejercicio");
  });
});

describe("weight goal", () => {
  it("always travels with the owner's id: the server rejects any other", async () => {
    const owner = newId();
    const mine = openDatabase(`user-${newId()}`, { ownerId: owner });
    await writeEntity(demo, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg: 70 }, now: T1 });
    await adoptDemoData(demo, mine, newId);
    await writeEntity(mine, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg: 72 }, now: T2 });
    // Repetirla no pisa la meta más reciente de la cuenta.
    expect(await adoptDemoData(demo, mine, newId)).toBe(0);
    expect((await takeBatch(mine, 100)).map((op) => op.entityId)).toEqual([owner, owner]);
    expect(await mine.table("weightGoal").toArray()).toMatchObject([{ id: owner, targetKg: 72 }]);
  });

  it("the settings of the account are never replaced by those of a browser just opened", async () => {
    user = openDatabase(`user-${newId()}`, { ownerId: newId() });
    await saveSettings(user, { sex: "FEMALE", trainingSince: "2020-01" });
    await saveSettings(demo, { warmups: "NEVER" });
    await adoptDemoData(demo, user, newId);
    expect(await readSettings(user)).toMatchObject({ sex: "FEMALE", trainingSince: "2020-01", warmups: "ALWAYS" });
  });

  it("keeps the choices of this device unless the account already has its own", async () => {
    await demo.meta.bulkPut([{ key: "weighIn", value: "ADVANCED" }, { key: "asksCheckIn", value: true }]);
    await user.meta.put({ key: "weighIn", value: "BEGINNER" });
    await adoptDemoData(demo, user, newId);
    expect((await user.meta.get("weighIn"))?.value).toBe("BEGINNER");
    expect((await user.meta.get("asksCheckIn"))?.value).toBe(true);
  });
});
