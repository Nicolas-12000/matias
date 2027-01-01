// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { newId, openDatabase, type MatiasDatabase } from "@matias/local-db";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resumeDay, savePeriod } from "./profile-data";
import { loadToday } from "./today-data";

const FRIDAY = "2027-01-08";
let db: MatiasDatabase;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${FRIDAY}T08:00:00`) });
  db = openDatabase(`matias-${newId()}`, { queueOperations: false });
  await db.table("routine").put({ id: "r", isActive: true });
  // Lunes, martes, jueves, viernes y sábado.
  await db.table("routineDay").bulkPut([1, 2, 3, 4, 5, 6, 7].map((day) => ({ id: `d${day}`, routineId: "r", dayOfWeek: day, kind: day === 3 || day === 7 ? "REST" : "WORKOUT", title: null })));
});
afterEach(async () => { vi.useRealTimers(); await db.delete(); });

it("«Hoy» takes the paused workouts out of the goal and puts today back when it is resumed (REQ-PROGRESS-6)", async () => {
  await db.table("workoutSession").put({ id: "s", routineDayId: "d1", gymId: null, localDate: "2027-01-04", startedAt: "2027-01-04T12:00:00.000Z", finishedAt: "2027-01-04T13:00:00.000Z", status: "COMPLETED" });
  expect(await loadToday(db, null)).toMatchObject({ week: { done: 1, planned: 5 }, excused: 0, pausedDays: [], trainedDays: [1] });
  await savePeriod(db, "pausePeriod", { id: "today", startsOn: FRIDAY, endsOn: FRIDAY });
  await savePeriod(db, "pausePeriod", { id: "past", startsOn: "2027-01-05", endsOn: "2027-01-06" });
  expect(await loadToday(db, null)).toMatchObject({ day: { id: "d5" }, week: { done: 1, planned: 3 }, excused: 2, pausedDays: [2, 5] });
  await resumeDay(db, FRIDAY);
  expect(await loadToday(db, null)).toMatchObject({ week: { done: 1, planned: 4 }, pausedDays: [2] });
});

it("has nothing to show without a routine", async () => {
  await db.table("routine").clear();
  expect(await loadToday(db, null)).toBeNull();
});
