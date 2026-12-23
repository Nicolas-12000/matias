// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import "fake-indexeddb/auto";
import { newId, openDatabase, writeEntity, type MatiasDatabase } from "@matias/local-db";
import { beforeEach, expect, it } from "vitest";
import { deloadDue, loadDeloadPlan, skipDeload } from "./deload";
import { shiftDate } from "./workout-text";

const TODAY = "2026-12-23";
const day = newId();
// Hacen falta al menos tres ejercicios en la semana para hablar de cansancio general.
const exercises = [newId(), newId(), newId()];
let db: MatiasDatabase;
const put = (entity: Parameters<typeof writeEntity>[1]["entity"], id: string, data: Record<string, unknown>) =>
  writeEntity(db, { opId: newId(), entity, entityId: id, data, now: `${TODAY}T10:00:00.000Z` });

beforeEach(async () => {
  db = openDatabase(newId(), { queueOperations: false });
  const routine = newId();
  await db.table("exercise").bulkPut(exercises.map((id) => ({ id, scope: "GLOBAL", name: "Press", equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [], clientUpdatedAt: "2026-01-01T00:00:00.000Z" })));
  await put("routine", routine, { name: "R", visibility: "PRIVATE", copiedFromId: null, isActive: true });
  await put("routineDay", day, { routineId: routine, dayOfWeek: 1, kind: "WORKOUT", title: "Upper" });
  for (const [position, exerciseId] of exercises.entries()) await put("routineExercise", newId(), { routineDayId: day, exerciseId, position, sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false, warmupSets: null, note: null });
  // Cuatro sesiones iguales: estancado.
  for (const ago of [19, 13, 7, 1]) {
    const session = newId();
    const date = shiftDate(TODAY, -ago);
    await put("workoutSession", session, { routineDayId: day, gymId: null, localDate: date, startedAt: `${date}T10:00:00.000Z`, finishedAt: `${date}T11:00:00.000Z`, status: "COMPLETED", incompleteReason: null });
    for (const exerciseId of exercises) for (const n of [1, 2, 3]) await put("setEntry", newId(), { sessionId: session, exerciseId, setNumber: n, side: null, isWarmup: false, weight: 60, unit: "KG", reps: 9, durationSeconds: null, performedAt: `${date}T10:0${n}:00.000Z` });
  }
});

it("offers a deload when the week is stalled, and stays quiet once answered", async () => {
  expect(await deloadDue(db, TODAY, null)).toBe(true);
  await skipDeload(db, TODAY);
  expect(await deloadDue(db, TODAY, null)).toBe(false);
  await skipDeload(db, shiftDate(TODAY, -7));
  expect(await deloadDue(db, TODAY, null)).toBe(true);
  await put("deloadPeriod", newId(), { startsOn: TODAY, endsOn: shiftDate(TODAY, 6) });
  expect(await deloadDue(db, TODAY, null)).toBe(false);
});

it("shows the week already worked out: same weight, half the sets, the range minimum", async () => {
  const [plan] = await loadDeloadPlan(db, TODAY);
  expect(plan?.exercises[0]?.target.sets).toEqual([{ weight: 60, repGoal: 8 }, { weight: 60, repGoal: 8 }]);
});
