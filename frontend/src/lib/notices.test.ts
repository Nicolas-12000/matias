// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase } from "@matias/local-db";
import { expect, it } from "vitest";
import { loadNotices, markNotices } from "./notices";

const TODAY = "2026-12-22";

it("says what is waiting, and nothing once it is solved", async () => {
  const db = openDatabase(newId());
  expect(await loadNotices(db, TODAY)).toMatchObject([{ kind: "weighIn", read: false }]);
  await db.meta.put({ key: "autoClosed", value: "s1" });
  await db.table("bodyWeightEntry").put({ id: "w", naturalKey: "2026-12-20", localDate: "2026-12-20", weightKg: 70 });
  expect(await loadNotices(db, TODAY)).toMatchObject([{ kind: "autoClosed" }]);
  await db.meta.delete("autoClosed");
  await db.table("workoutSession").put({ id: "s1", routineDayId: null, gymId: null, localDate: TODAY, startedAt: "2026-12-22T10:00:00Z", finishedAt: null, status: "IN_PROGRESS" });
  expect(await loadNotices(db, TODAY)).toMatchObject([{ kind: "workout", left: 0 }]);
  db.close();
});

it("keeps read and deleted ones apart, and the next occurrence is new", async () => {
  const db = openDatabase(newId());
  await db.meta.put({ key: "coachChange", value: { name: "Beto", at: "2026-12-21T15:00:00Z" } });
  await db.meta.put({ key: "rejected", value: [{ opId: "o1", errorId: "MAT-7F3K2Q" }] });
  const [rejected, coach, weighIn] = await loadNotices(db, TODAY);
  expect([rejected, coach, weighIn]).toMatchObject([{ errorId: "MAT-7F3K2Q" }, { name: "Beto", date: "2026-12-21" }, { kind: "weighIn" }]);
  await markNotices(db, [coach!.id], "read");
  await markNotices(db, [weighIn!.id, rejected!.id], "gone");
  expect(await loadNotices(db, TODAY)).toMatchObject([{ kind: "coach", read: true }]);
  expect((await loadNotices(db, "2026-12-29")).map((n) => n.kind)).toContain("weighIn");
  db.close();
});

it("does not forget a deleted one while an open workout hides it", async () => {
  const db = openDatabase(newId());
  const [weighIn] = await loadNotices(db, TODAY);
  await markNotices(db, [weighIn!.id], "gone");
  await db.table("workoutSession").put({ id: "s1", routineDayId: null, gymId: null, localDate: TODAY, startedAt: "2026-12-22T10:00:00Z", finishedAt: null, status: "IN_PROGRESS" });
  await markNotices(db, ["workout:s1"], "read");
  await db.table("workoutSession").update("s1", { status: "COMPLETED", finishedAt: "2026-12-22T11:00:00Z" });
  expect(await loadNotices(db, TODAY)).toEqual([]);
  db.close();
});

it("keeps only the latest marks, and marking again makes one the latest", async () => {
  const db = openDatabase(newId());
  await markNotices(db, ["old", "again"], "read");
  await markNotices(db, Array.from({ length: 49 }, (_, i) => `n${i}`), "read");
  await markNotices(db, ["again"], "gone");
  const marks = (await db.meta.get("noticeMarks"))!.value as Record<string, string>;
  expect(Object.keys(marks)).toHaveLength(50);
  expect(marks).toMatchObject({ again: "gone" });
  expect(marks).not.toHaveProperty("old");
  db.close();
});
