// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, describe, expect, it, vi } from "vitest";
import { openDatabase, type MatiasDatabase } from "./db";
import { newId } from "./ids";
import { dismissRejected, rejectedRecords, retryRejected, backoffDelayMs, createSyncScheduler, runSync, withSyncLock, type Transport } from "./sync-engine";
import { pendingCount, writeEntity } from "./store";

const T0 = Date.parse("2026-12-15T12:00:00.000Z");
let db: MatiasDatabase;
beforeEach(() => {
  db = openDatabase(`test-${newId()}`);
});

const goal = (targetKg = 70) =>
  writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg }, now: "2026-12-15T11:00:00.000Z" });
const emptyPage = { kind: "ok", body: { changes: [], nextCursor: "c1", hasMore: false } } as const;
const transport = (over: Partial<Transport> = {}): Transport => ({
  push: async (ops) => ({ kind: "ok", body: ops.map((op) => ({ opId: op.opId, status: "APPLIED" as const })) }),
  pull: async () => emptyPage,
  ...over,
});
const options = { now: () => T0, random: () => 0 };

describe("runSync", () => {
  it("pushes the outbox in batches of 100 and empties it", async () => {
    for (let i = 0; i < 230; i++) await goal(i + 1);
    const sizes: number[] = [];
    const t = transport({
      push: async (ops) => {
        sizes.push(ops.length);
        return { kind: "ok", body: ops.map((op) => ({ opId: op.opId, status: "APPLIED" as const })) };
      },
    });
    expect(await runSync(db, t, options)).toMatchObject({ status: "done" });
    expect(sizes).toEqual([100, 100, 30]);
    expect(await pendingCount(db)).toBe(0);
  });

  it("removes rejected operations from the outbox and keeps them to show \"could not be saved\"", async () => {
    await goal();
    const t = transport({
      push: async (ops) => ({ kind: "ok", body: ops.map((op) => ({ opId: op.opId, status: "REJECTED" as const, code: "VALIDATION_FAILED", errorId: "MAT-7F3K2Q" })) }),
    });
    const result = await runSync(db, t, options);
    expect(result).toMatchObject({ status: "done", rejected: 1 });
    expect(await pendingCount(db)).toBe(0);
    expect((await db.table("meta").get("rejected"))?.value).toMatchObject([{ code: "VALIDATION_FAILED", errorId: "MAT-7F3K2Q", entity: "weightGoal" }]);
  });

  it("a rejected record can be sent again as it is now, or taken off the list", async () => {
    await goal();
    const reject = transport({ push: async (ops) => ({ kind: "ok", body: ops.map((op) => ({ opId: op.opId, status: "REJECTED" as const, code: "VALIDATION_FAILED" })) }) });
    await runSync(db, reject, options);
    const [first] = await rejectedRecords(db);
    await retryRejected(db, first!.opId);
    expect(await rejectedRecords(db)).toEqual([]);
    expect(await db.outbox.toArray()).toMatchObject([{ entity: "weightGoal", action: "UPSERT", entityId: first!.entityId, payload: first!.payload }]);

    await runSync(db, reject, options);
    const [second] = await rejectedRecords(db);
    expect(second!.opId).not.toBe(first!.opId);
    await dismissRejected(db, second!.opId);
    expect(await rejectedRecords(db)).toEqual([]);
    expect(await pendingCount(db)).toBe(0);
  });

  it("only pushes when asked to skip the pull", async () => {
    await goal();
    const pull = vi.fn(async () => emptyPage);
    expect(await runSync(db, transport({ pull }), { ...options, pull: false })).toMatchObject({ status: "done", pushed: 1 });
    expect(pull).not.toHaveBeenCalled();
  });

  it("pulls every page and stores the cursor", async () => {
    const pages = [
      { kind: "ok", body: { changes: [], nextCursor: "c1", hasMore: true } },
      { kind: "ok", body: { changes: [], nextCursor: "c2", hasMore: false } },
    ] as const;
    const seen: Array<string | null> = [];
    let i = 0;
    const t = transport({ pull: async (cursor) => { seen.push(cursor); return pages[i++]!; } });
    await runSync(db, t, options);
    expect(seen).toEqual([null, "c1"]);
    expect((await db.table("meta").get("cursor"))?.value).toBe("c2");
  });

  it("a long history comes down at a pace the server never takes for a machine", async () => {
    let at = T0;
    let left = 95;
    const calls: number[] = [];
    const t = transport({ pull: async () => { calls.push(at); left -= 1; return { kind: "ok", body: { ...emptyPage.body, hasMore: left > 0 } }; } });
    await runSync(db, t, { ...options, now: () => at, wait: async (ms) => { at += ms; } });
    const most = (spanMs: number) => Math.max(...calls.map((from) => calls.filter((c) => c >= from && c < from + spanMs).length));
    expect(calls).toHaveLength(95);
    // El servidor expulsa con más de 20 en 10 s o de 300 en 5 min (ADR-006).
    expect(most(10_000)).toBeLessThanOrEqual(16);
    expect(most(300_000)).toBeLessThan(300);
    expect(calls[7]).toBe(T0);
  });

  it("keeps the outbox and honors Retry-After across reloads", async () => {
    await goal();
    const t = transport({ push: async () => ({ kind: "retry", retryAfterSeconds: 30 }) });
    expect(await runSync(db, t, options)).toMatchObject({ status: "waiting" });
    expect(await pendingCount(db)).toBe(1);

    const push = vi.fn(t.push);
    const early = await runSync(db, { ...t, push }, { ...options, now: () => T0 + 10_000 });
    expect(early).toMatchObject({ status: "waiting" });
    expect(push).not.toHaveBeenCalled();

    expect(await runSync(db, transport(), { ...options, now: () => T0 + 31_000 })).toMatchObject({ status: "done" });
  });

  it("pauses with exponential backoff after three failures in a row and resets on success", async () => {
    await goal();
    const failing = transport({ push: async () => ({ kind: "retry" }) });
    let now = T0;
    for (let i = 0; i < 3; i++) {
      await runSync(db, failing, { ...options, now: () => now });
      now += 1;
    }
    const state = (await db.table("meta").get("backoff"))?.value as { failures: number; nextAttemptAt: number };
    expect(state.failures).toBe(3);
    expect(state.nextAttemptAt).toBeGreaterThanOrEqual(T0 + 5_000);
    await runSync(db, transport(), { ...options, now: () => state.nextAttemptAt + 1 });
    expect((await db.table("meta").get("backoff"))?.value).toMatchObject({ failures: 0 });
  });

  it("a manual sync skips its own pause but not the server's Retry-After", async () => {
    await goal();
    const failing = transport({ push: async () => ({ kind: "retry" }) });
    for (let i = 0; i < 3; i++) await runSync(db, failing, options);
    expect(await runSync(db, transport(), options)).toMatchObject({ status: "waiting" });
    expect(await runSync(db, transport(), { ...options, manual: true })).toMatchObject({ status: "done", pushed: 1 });
    await goal();
    await runSync(db, transport({ push: async () => ({ kind: "retry", retryAfterSeconds: 30 }) }), options);
    expect(await runSync(db, transport(), { ...options, manual: true })).toMatchObject({ status: "waiting" });
  });

  it("reports an expired session and a required update without dropping anything", async () => {
    await goal();
    expect(await runSync(db, transport({ push: async () => ({ kind: "auth" }) }), options)).toMatchObject({ status: "auth" });
    expect(await runSync(db, transport({ push: async () => ({ kind: "update" }) }), options)).toMatchObject({ status: "update" });
    expect(await pendingCount(db)).toBe(1);
  });
});

describe("backoffDelayMs", () => {
  it("is 5 s, 15 s, 45 s and caps at 15 min, with jitter only upwards up to 20 %", () => {
    expect([3, 4, 5].map((n) => backoffDelayMs(n, 0))).toEqual([5_000, 15_000, 45_000]);
    expect(backoffDelayMs(20, 0)).toBe(900_000);
    expect(backoffDelayMs(3, 1)).toBe(6_000);
  });
  it("no pause below three failures", () => {
    expect(backoffDelayMs(2, 0)).toBe(0);
  });
});

describe("withSyncLock", () => {
  it("skips when another tab already holds the lock", async () => {
    const locks = { request: async (_n: string, _o: unknown, cb: (l: unknown) => Promise<unknown>) => cb(null) };
    const run = vi.fn(async () => "x");
    expect(await withSyncLock(run, locks as never)).toEqual({ ran: false });
    expect(run).not.toHaveBeenCalled();
  });
  it("runs when the lock is free", async () => {
    const locks = { request: async (_n: string, _o: unknown, cb: (l: unknown) => Promise<unknown>) => cb({}) };
    expect(await withSyncLock(async () => 7, locks as never)).toEqual({ ran: true, value: 7 });
  });
});

describe("createSyncScheduler", () => {
  it("batches many changes into one run after 2 s of quiet, never later than 10 s", () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const scheduler = createSyncScheduler(run);
    for (let i = 0; i < 50; i++) { scheduler.schedule(); vi.advanceTimersByTime(100); }
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2_000);
    expect(run).toHaveBeenCalledTimes(1);

    for (let i = 0; i < 20; i++) { scheduler.schedule(); vi.advanceTimersByTime(1_000); }
    expect(run.mock.calls.length).toBeGreaterThanOrEqual(2);
    vi.useRealTimers();
  });
});
