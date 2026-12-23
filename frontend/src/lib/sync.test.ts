// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, pendingCount, writeEntity, type MatiasDatabase, type Transport } from "@matias/local-db";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setSyncState } from "@/lib/sync-state";
import { createSync, MANUAL_EVERY_MS, PULL_EVERY_MS } from "./sync";

vi.mock("@/lib/sync-state", () => ({ setSyncState: vi.fn() }));

let db: MatiasDatabase;
let clock = 0;
const locks = { request: async <R>(_: string, __: { ifAvailable: true }, run: (lock: object | null) => Promise<R>) => run({}) };
const page = { kind: "ok", body: { changes: [], nextCursor: "c", hasMore: false } } as const;
const pushed: Transport["push"] = async (ops) => ({ kind: "ok", body: ops.map((op) => ({ opId: op.opId, status: "APPLIED" as const })) });
const change = () => writeEntity(db, { opId: newId(), entity: "weightGoal", entityId: newId(), data: { targetKg: 70 }, now: "2026-12-15T11:00:00.000Z" });
const make = (transport: Transport, session = { drop: vi.fn(), expire: vi.fn(async () => undefined) }, lock = locks) => ({ session, sync: createSync({ db, transport, session, locks: lock, now: () => clock }) });

beforeEach(() => {
  db = openDatabase(`sync-${newId()}`);
  clock = 1_000_000;
  vi.stubGlobal("navigator", { onLine: true });
});

describe("sync", () => {
  it("asks for changes once and then only pushes until 15 minutes pass", async () => {
    const pull = vi.fn(async () => page);
    const { sync } = make({ push: pushed, pull });
    await sync.run();
    await change();
    await sync.run();
    expect(pull).toHaveBeenCalledTimes(1);
    expect(await pendingCount(db)).toBe(0);
    clock += PULL_EVERY_MS;
    await sync.run();
    expect(pull).toHaveBeenCalledTimes(2);
  });

  it("tries once with a new token before ending the session, and keeps what was pending", async () => {
    await change();
    const push = vi.fn(async () => ({ kind: "auth" as const }));
    const { sync, session } = make({ push, pull: async () => page });
    await sync.run();
    expect(push).toHaveBeenCalledTimes(2);
    expect(session.expire).toHaveBeenCalledTimes(1);
    expect(await pendingCount(db)).toBe(1);
  });

  it("does not end the session when the new token works", async () => {
    await change();
    let first = true;
    const { sync, session } = make({ push: async (ops) => { if (first) { first = false; return { kind: "auth" }; } return pushed(ops); }, pull: async () => page });
    await sync.run();
    expect(session.expire).not.toHaveBeenCalled();
    expect(await pendingCount(db)).toBe(0);
  });

  it("by hand it sends and asks right away, but repeated taps are one attempt", async () => {
    const pull = vi.fn(async () => page);
    const { sync } = make({ push: pushed, pull });
    await sync.run();
    await change();
    await sync.manual();
    await sync.manual();
    expect(await pendingCount(db)).toBe(0);
    expect(pull).toHaveBeenCalledTimes(2);
    clock += MANUAL_EVERY_MS;
    await sync.manual();
    expect(pull).toHaveBeenCalledTimes(3);
  });

  it("says it is still syncing when another attempt holds the lock, never that a tap is needed", async () => {
    await change();
    const taken = { request: async <R>(_: string, __: { ifAvailable: true }, run: (lock: object | null) => Promise<R>) => run(null) };
    await make({ push: pushed, pull: async () => page }, undefined, taken).sync.manual();
    expect(setSyncState).toHaveBeenLastCalledWith({ status: "syncing" });
  });

  it("sends nothing while offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await change();
    const push = vi.fn(pushed);
    await make({ push, pull: async () => page }).sync.run();
    expect(push).not.toHaveBeenCalled();
  });
});
