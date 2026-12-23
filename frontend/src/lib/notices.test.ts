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
  await markNotices(db, [coach!.id], "read", TODAY);
  await markNotices(db, [weighIn!.id, rejected!.id], "gone", TODAY);
  expect(await loadNotices(db, TODAY)).toMatchObject([{ kind: "coach", read: true }]);
  // La semana siguiente vuelve a tocar pesarse, y una marca vieja no se queda guardada.
  expect((await loadNotices(db, "2026-12-29")).map((n) => n.kind)).toContain("weighIn");
  await markNotices(db, [], "read", "2027-02-01");
  expect(Object.keys((await db.meta.get("noticeMarks"))!.value as object)).toEqual([rejected!.id]);
  db.close();
});
