// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase, runSync, writeEntity } from "@matias/local-db";
import { expect, it } from "vitest";
import { compare, loadLocalData } from "./data-check";

it("says which record was rejected, in words, and only lists what exists", async () => {
  const db = openDatabase(newId());
  const exerciseId = newId();
  await db.table("exercise").put({ id: exerciseId, scope: "GLOBAL", name: "Press de banca", clientUpdatedAt: "" });
  await writeEntity(db, {
    opId: newId(), entity: "setEntry", entityId: newId(), now: "2026-12-20T10:00:00.000Z",
    data: { sessionId: newId(), exerciseId, setNumber: 1, side: null, weight: 60, unit: "KG", reps: 10, durationSeconds: null, performedAt: "2026-12-20T10:00:00.000Z", isWarmup: false },
  });
  await runSync(db, {
    push: async (ops) => ({ kind: "ok", body: ops.map((o) => ({ opId: o.opId, status: "REJECTED" as const, code: "RESOURCE_NOT_FOUND", errorId: "MAT-7F3K2Q" })) }),
    pull: async () => ({ kind: "retry" }),
  }, { now: () => 0, random: () => 0, pull: false });
  const data = await loadLocalData(db);
  expect(data.rejected).toMatchObject([{ what: "Series · Press de banca · 60 kg × 10 · 20 de dic", errorId: "MAT-7F3K2Q" }]);
  expect(data.pending).toBe(0);
  expect(compare(data.counts, { setEntry: 0, workoutSession: 2 })).toEqual([{ kind: "workoutSession", here: 0, account: 2 }, { kind: "setEntry", here: 1, account: 0 }]);
});
