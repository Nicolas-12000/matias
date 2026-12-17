// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, describe, expect, it } from "vitest";
import { databaseName, openDatabase, type MatiasDatabase } from "./db";
import { newId } from "./ids";
import { applyPullPage } from "./pull";
import { deleteEntity, pendingCount, removeApplied, takeBatch, writeEntity } from "./store";
import { STORES_BY_VERSION } from "./db";

const NOW = "2026-12-15T11:42:10.000Z";
const set = (over: Record<string, unknown> = {}) => ({
  sessionId: newId(), exerciseId: newId(), setNumber: 1, side: null, weight: 80, reps: 10,
  durationSeconds: null, performedAt: NOW, ...over,
});

let db: MatiasDatabase;
beforeEach(async () => {
  db = openDatabase(`test-${newId()}`);
});

describe("databaseName", () => {
  it("is per user so another account can never read it", () => {
    expect(databaseName("abc")).toBe("matias-abc");
    expect(databaseName(null)).toBe("matias-demo");
  });
});

describe("writeEntity", () => {
  it("writes the row and queues the operation in one step", async () => {
    const id = newId();
    await writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: id, data: { targetKg: 70 }, now: NOW });
    expect(await db.table("weightGoal").get(id)).toMatchObject({ id, targetKg: 70 });
    expect(await pendingCount(db)).toBe(1);
  });

  it("the demo database queues nothing", async () => {
    const demo = openDatabase(`test-${newId()}`, { queueOperations: false });
    await writeEntity(demo, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg: 70 }, now: NOW });
    expect(await pendingCount(demo)).toBe(0);
  });

  it("a second tap on the same set reuses the row instead of duplicating it (category A)", async () => {
    const data = set();
    const first = newId();
    await writeEntity(db, { opId: newId(), entity: "setEntry", entityId: first, data, now: NOW });
    await writeEntity(db, { opId: newId(), entity: "setEntry", entityId: newId(), data: { ...data, reps: 11 }, now: NOW });
    const rows = await db.table("setEntry").toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: first, reps: 11 });
    const queued = await takeBatch(db, 100);
    expect(queued.map((op) => op.entityId)).toEqual([first, first]);
  });

  it("a second weight for the same day replaces the first", async () => {
    await writeEntity(db, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: { localDate: "2026-12-15", weightKg: 80 }, now: NOW });
    await writeEntity(db, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: { localDate: "2026-12-15", weightKg: 79.5 }, now: NOW });
    expect(await db.table("bodyWeightEntry").count()).toBe(1);
  });

  it("rejects data that does not match the contract before storing anything", async () => {
    await expect(
      writeEntity(db, { opId: newId(), entity: "bodyWeightEntry", entityId: newId(), data: { localDate: "x", weightKg: -1 }, now: NOW }),
    ).rejects.toThrow();
    expect(await pendingCount(db)).toBe(0);
  });
});

describe("outbox", () => {
  it("keeps order so a routine is pushed before its days", async () => {
    const ids = [newId(), newId(), newId()];
    for (const id of ids) {
      await writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: id, data: { targetKg: 70 }, now: NOW });
    }
    expect((await takeBatch(db, 100)).map((op) => op.entityId)).toEqual(ids);
  });

  it("never returns more than the batch limit", async () => {
    for (let i = 0; i < 5; i++) {
      await writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg: 70 }, now: NOW });
    }
    expect(await takeBatch(db, 3)).toHaveLength(3);
  });

  it("removes only the confirmed operations", async () => {
    const ops = [newId(), newId()];
    for (const opId of ops) {
      await writeEntity(db, { opId, entity: "weightGoal", entityId: newId(), data: { targetKg: 70 }, now: NOW });
    }
    await removeApplied(db, [ops[0] as string]);
    expect((await takeBatch(db, 100)).map((op) => op.opId)).toEqual([ops[1]]);
  });

  it("a delete removes the row and queues a DELETE", async () => {
    const id = newId();
    await writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: id, data: { targetKg: 70 }, now: NOW });
    await deleteEntity(db, { opId: newId(), entity: "weightGoal", entityId: id, now: NOW });
    expect(await db.table("weightGoal").get(id)).toBeUndefined();
    expect((await takeBatch(db, 100)).map((op) => op.action)).toEqual(["UPSERT", "DELETE"]);
  });
});

describe("applyPullPage", () => {
  const change = (entityId: string, targetKg: number, deleted = false) => ({
    entity: "weightGoal", id: entityId, updatedAt: NOW, deleted, data: { targetKg },
  });
  const page = (changes: unknown[], nextCursor = "c1") => ({ changes, nextCursor, hasMore: false });

  it("stores the changes and the cursor together", async () => {
    const id = newId();
    await applyPullPage(db, page([change(id, 72)]));
    expect(await db.table("weightGoal").get(id)).toMatchObject({ targetKg: 72 });
    expect((await db.table("meta").get("cursor"))?.value).toBe("c1");
  });

  it("an invalid page changes nothing, not even the cursor", async () => {
    const id = newId();
    await expect(applyPullPage(db, page([change(id, 72), { entity: "nope" }], "c2"))).rejects.toThrow();
    expect(await db.table("weightGoal").count()).toBe(0);
    expect(await db.table("meta").get("cursor")).toBeUndefined();
  });

  it("applies tombstones as deletions", async () => {
    const id = newId();
    await applyPullPage(db, page([change(id, 72)]));
    await applyPullPage(db, page([change(id, 72, true)], "c2"));
    expect(await db.table("weightGoal").get(id)).toBeUndefined();
  });

  it("does not overwrite a row that still has a pending local change", async () => {
    const id = newId();
    await writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: id, data: { targetKg: 65 }, now: NOW });
    await applyPullPage(db, page([change(id, 99)]));
    expect(await db.table("weightGoal").get(id)).toMatchObject({ targetKg: 65 });
  });

  it("stores a global exercise and a personal one in the same table", async () => {
    const data = {
      scope: "GLOBAL", name: "Press banca", equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED",
      laterality: "BILATERAL", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [],
    };
    await applyPullPage(db, page([{ entity: "globalExercise", id: newId(), updatedAt: NOW, deleted: false, data }]));
    expect(await db.table("exercise").count()).toBe(1);
  });
});

describe("schema versions", () => {
  it("every version keeps the outbox so a migration can never drop pending operations", () => {
    for (const stores of STORES_BY_VERSION) expect(Object.keys(stores)).toContain("outbox");
  });
});
