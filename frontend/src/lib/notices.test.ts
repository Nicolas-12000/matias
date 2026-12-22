// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase } from "@matias/local-db";
import { expect, it } from "vitest";
import { loadNotices } from "./notices";

it("says what is waiting, and nothing once it is solved", async () => {
  const db = openDatabase(newId());
  expect(await loadNotices(db, "2026-12-22")).toEqual([{ kind: "weighIn" }]);
  await db.meta.put({ key: "autoClosed", value: "s1" });
  await db.table("bodyWeightEntry").put({ id: "w", naturalKey: "2026-12-20", localDate: "2026-12-20", weightKg: 70 });
  expect(await loadNotices(db, "2026-12-22")).toEqual([{ kind: "autoClosed" }]);
  await db.meta.delete("autoClosed");
  await db.table("workoutSession").put({ id: "s1", routineDayId: null, gymId: null, localDate: "2026-12-22", startedAt: "2026-12-22T10:00:00Z", finishedAt: null, status: "IN_PROGRESS" });
  expect(await loadNotices(db, "2026-12-22")).toEqual([{ kind: "workout", left: 0 }]);
  db.close();
});
