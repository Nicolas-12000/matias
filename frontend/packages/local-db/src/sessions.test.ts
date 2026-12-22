// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type MatiasDatabase } from "./db";
import { newId } from "./ids";
import { closeIdleSessions, finishSession, reopenSession, startSession } from "./sessions";
import { takeBatch, writeEntity } from "./store";

const at = (hhmm: string, day = "2026-12-14") => `${day}T${hhmm}:00.000Z`;
let db: MatiasDatabase;
beforeEach(() => {
  db = openDatabase(`test-${newId()}`);
});

const start = (now: string, sessionId = newId()) =>
  startSession(db, { opId: newId(), sessionId, now, localDate: now.slice(0, 10), routineDayId: null, gymId: null });
const logSet = (sessionId: string, setNumber: number, performedAt: string) =>
  writeEntity(db, {
    opId: newId(), entity: "setEntry", entityId: newId(), now: performedAt,
    data: { sessionId, exerciseId: newId(), setNumber, side: null, weight: 80, unit: "KG", reps: 10, durationSeconds: null, performedAt, isWarmup: false },
  });
const status = async (id: string) => (await db.table("workoutSession").get(id))?.status;

describe("startSession", () => {
  it("opens a session IN_PROGRESS and queues it", async () => {
    const { session, reused } = await start(at("06:00"));
    expect(reused).toBe(false);
    expect(await status(session.id)).toBe("IN_PROGRESS");
    expect((await takeBatch(db, 10)).map((op) => op.entity)).toEqual(["workoutSession"]);
  });

  it("a second tap reuses the open session instead of creating another (P28)", async () => {
    const first = await start(at("06:00"));
    const second = await start(at("06:01"));
    expect(second.reused).toBe(true);
    expect(second.session.id).toBe(first.session.id);
    expect(await db.table("workoutSession").count()).toBe(1);
  });
});

describe("closeIdleSessions", () => {
  it("closes at the last set after two idle hours (P30)", async () => {
    const { session } = await start(at("06:00"));
    await logSet(session.id, 1, at("07:00"));
    const closed = await closeIdleSessions(db, at("09:01"), newId);
    expect(closed.map((s) => s.id)).toEqual([session.id]);
    expect(await db.table("workoutSession").get(session.id)).toMatchObject({ status: "AUTO_CLOSED", finishedAt: at("07:00") });
  });

  it("discards a session that never got a set (P36)", async () => {
    const { session } = await start(at("06:00"));
    await closeIdleSessions(db, at("08:00"), newId);
    expect(await status(session.id)).toBe("DISCARDED");
  });

  it("leaves a recent session alone and is repeatable", async () => {
    const { session } = await start(at("06:00"));
    await logSet(session.id, 1, at("07:00"));
    expect(await closeIdleSessions(db, at("08:30"), newId)).toHaveLength(0);
    await closeIdleSessions(db, at("10:00"), newId);
    expect(await closeIdleSessions(db, at("10:00"), newId)).toHaveLength(0);
  });
});

describe("finishSession and reopenSession", () => {
  it("finishes as COMPLETED or INCOMPLETE with a reason", async () => {
    const { session } = await start(at("06:00"));
    await logSet(session.id, 1, at("06:30"));
    await finishSession(db, session.id, { incomplete: true, reason: "FATIGUE" }, at("07:30"), newId());
    expect(await db.table("workoutSession").get(session.id)).toMatchObject({ status: "INCOMPLETE", incompleteReason: "FATIGUE", finishedAt: at("07:30") });
  });

  it("reopens an auto-closed session and keeps its original date (P33)", async () => {
    const { session } = await start(at("06:00"));
    await logSet(session.id, 1, at("07:00"));
    await closeIdleSessions(db, at("10:00"), newId);
    expect(await reopenSession(db, session.id, at("20:00", "2026-12-15"), newId())).toBe(true);
    expect(await db.table("workoutSession").get(session.id)).toMatchObject({ status: "IN_PROGRESS", finishedAt: null, localDate: "2026-12-14" });
    await finishSession(db, session.id, { incomplete: false }, at("21:00", "2026-12-15"), newId());
    expect(await status(session.id)).toBe("COMPLETED");
  });

  it("does not reopen after 72 hours (P34) or after another session started (P35)", async () => {
    const a = await start(at("06:00"));
    await logSet(a.session.id, 1, at("07:00"));
    await closeIdleSessions(db, at("10:00"), newId);
    expect(await reopenSession(db, a.session.id, at("07:01", "2026-12-17"), newId())).toBe(false);
    await start(at("08:00", "2026-12-15"));
    expect(await reopenSession(db, a.session.id, at("09:00", "2026-12-15"), newId())).toBe(false);
  });

  it("does not reopen while another session is open", async () => {
    const a = await start(at("06:00"));
    await logSet(a.session.id, 1, at("07:00"));
    await finishSession(db, a.session.id, { incomplete: true }, at("07:05"), newId());
    await start(at("07:10"));
    expect(await reopenSession(db, a.session.id, at("07:20"), newId())).toBe(false);
  });
});
