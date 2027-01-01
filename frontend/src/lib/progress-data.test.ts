// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { correctSet, logSet, newId, openDatabase, writeEntity, type MatiasDatabase, type WritableEntity } from "@matias/local-db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { deletePeriod, endPeriod, exportData, listPauses, loadProfile, resumeDay, savePeriod, setGoal, setPhase } from "./profile-data";
import { generalTrend, loadBody, loadConsistency, loadHistory, loadLastSets, loadMuscles, loadOverview, loadSession, loadStrength, loadTotals, metWeeks, projectionEnd, setsSoFar, weeklyChange, type Range } from "./progress-data";

const TODAY = "2026-12-23"; // miércoles
const bench = newId();
const pullUp = newId();
let db: MatiasDatabase;
let routineDays: string[];

const put = (entity: WritableEntity, data: Record<string, unknown>, id = newId()) =>
  writeEntity(db, { opId: newId(), entity, entityId: id, data, now: "2026-12-01T00:00:00.000Z" }).then(() => id);

async function train(localDate: string, sets: Array<[number, number]>, exerciseId = bench, day = routineDays[0]!) {
  const sessionId = newId();
  let n = 0;
  for (const [weight, amount] of sets) {
    n += 1;
    await logSet(db, {
      opId: newId(), sessionOpId: newId(), sessionId, setId: newId(), now: `${localDate}T12:0${n}:00.000Z`, localDate, routineDayId: day, gymId: null,
      exerciseId, setNumber: n, side: null, weight, unit: "KG", amount, measure: "REPS", isWarmup: false,
    });
  }
  await db.table("workoutSession").update(sessionId, { status: "COMPLETED", finishedAt: `${localDate}T13:00:00.000Z` });
  return sessionId;
}

beforeEach(async () => {
  db = openDatabase(`matias-${newId()}`, { queueOperations: false });
  const exercise = { scope: "PERSONAL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", defaultIncrement: null, archivedAt: null };
  await put("personalExercise", { ...exercise, name: "Press", equipmentType: "BARBELL", bodyweightFactor: null, muscles: [{ muscle: "CHEST", role: "PRIMARY" }, { muscle: "TRICEPS", role: "SECONDARY" }] }, bench);
  await put("personalExercise", { ...exercise, name: "Dominadas", equipmentType: "BODYWEIGHT", bodyweightFactor: 1, muscles: [{ muscle: "BACK", role: "PRIMARY" }] }, pullUp);
  const routineId = await put("routine", { name: "R", visibility: "PRIVATE", copiedFromId: null, isActive: true });
  routineDays = await Promise.all([1, 2, 3, 4, 5, 6, 7].map((dayOfWeek) => put("routineDay", { routineId, dayOfWeek, kind: dayOfWeek <= 2 ? "WORKOUT" : "REST", title: dayOfWeek === 1 ? "Empuje" : null })));
});
afterEach(() => db.delete());

it("counts the same with years of sessions, when the whole table is read at once", async () => {
  const at = (i: number) => new Date(Date.parse("2026-12-20") - i * 86_400_000).toISOString();
  const n = 201;
  await db.table("workoutSession").bulkPut(Array.from({ length: n + 1 }, (_, i) => ({ id: `s${i}`, routineDayId: routineDays[0], gymId: null, localDate: at(i).slice(0, 10), startedAt: at(i), finishedAt: at(i), status: i === n ? "DISCARDED" : "COMPLETED" })));
  await db.table("setEntry").bulkPut(Array.from({ length: n + 1 }, (_, i) => [false, true].map((isWarmup) => ({ id: `${i}${isWarmup}`, naturalKey: `${i}${isWarmup}`, sessionId: `s${i}`, exerciseId: bench, setNumber: 1, side: null, weight: 60, unit: "KG", reps: 10, durationSeconds: null, performedAt: at(i), isWarmup }))).flat());
  expect(await loadTotals(db, { today: TODAY, range: "all" })).toEqual({ sessions: n, sets: n });
  expect(await loadTotals(db, { today: TODAY, range: "4w" })).toEqual({ sessions: 25, sets: 25 });
});

describe("consistency", () => {
  it("rest days are never a miss and a paused week does not break the streak", async () => {
    for (const date of ["2026-11-30", "2026-12-01", "2026-12-14", "2026-12-16", "2026-12-21"]) await train(date, [[60, 10]]);
    await put("pausePeriod", { startsOn: "2026-12-08", endsOn: "2026-12-10", reason: "TRAVEL" });
    const c = (await loadConsistency(db, TODAY))!;
    expect(c).toMatchObject({ streak: 2, best: 2, total: 5 });
    expect(c.week).toEqual({ done: 1, planned: 2, met: false });
    const week = c.weeks.at(-1)!;
    expect(week.map((d) => d.kind)).toEqual(["done", "empty", "rest", "future", "future", "future", "future"]);
    expect(week[0]).toMatchObject({ date: "2026-12-21", sets: 1, title: "Empuje" });
  });

  it("a paused workout leaves the goal, past or current, and has its own mark in the calendar", async () => {
    for (const date of ["2026-12-14", "2026-12-21"]) await train(date, [[60, 10]]);
    expect(await loadConsistency(db, TODAY)).toMatchObject({ streak: 0, excused: 0 });
    const pause = async (id: string, day: string) => savePeriod(db, "pausePeriod", { id, startsOn: day, endsOn: day });
    await pause("past", "2026-12-15");
    await pause("now", "2026-12-22");
    const c = (await loadConsistency(db, TODAY))!;
    expect(c).toMatchObject({ streak: 1, best: 1, excused: 1, week: { done: 1, planned: 1, met: true } });
    expect(metWeeks(c.past, { today: TODAY, range: "all" })).toEqual({ met: 1, of: 1 });
    expect(c.weeks.slice(-2).map((w) => w[1]!.kind)).toEqual(["paused", "paused"]);
    expect((await listPauses(db)).map((p) => p.id)).toEqual(["now", "past"]);
    await deletePeriod(db, "pausePeriod", "past");
    expect((await loadConsistency(db, TODAY))!.streak).toBe(0);
  });

  it("has nothing to measure without a routine", async () => {
    await db.table("routine").clear();
    expect(await loadConsistency(db, TODAY)).toBeNull();
  });
});

describe("from general to specific", () => {
  it("each exercise keeps its own marks and the general line is their median change", async () => {
    await put("bodyWeightEntry", { localDate: "2026-12-01", weightKg: 75 });
    await train("2026-12-01", [[60, 10]]);
    await train("2026-12-08", [[66, 10]]);
    await train("2026-12-08", [[0, 5]], pullUp);
    const rows = await loadOverview(db, { today: TODAY, range: "12w" });
    expect(rows.map((r) => [r.name, r.group, r.points.length])).toEqual([["Press", "CHEST", 2], ["Dominadas", "BACK", 1]]);
    // Dominadas solo tiene una semana: todavía no cuenta.
    expect(generalTrend(rows)).toEqual([{ date: "2026-11-30", value: 0 }, { date: "2026-12-07", value: 10 }]);
    expect(generalTrend([])).toEqual([]);
  });

  it("adds up the sets day by day, starting from zero at least a week ago", () => {
    const first = setsSoFar([{ days: [{ date: "2026-12-23", value: 3 }] }, { days: [{ date: "2026-12-23", value: 2 }] }], "2026-12-23");
    expect(first).toHaveLength(8);
    expect([first[0], first.at(-2)!.value, first.at(-1)]).toEqual([{ date: "2026-12-16", value: 0 }, 0, { date: "2026-12-23", value: 5 }]);
    const later = setsSoFar([{ days: [{ date: "2026-12-01", value: 3 }, { date: "2026-12-10", value: 4 }] }], "2026-12-23");
    expect([later[0], later[1]!.value, later.at(-1)!.value]).toEqual([{ date: "2026-11-30", value: 0 }, 3, 7]);
  });

  it("claims no change until an exercise is repeated, and goes day by day during the first week", () => {
    const day = (date: string, value: number) => ({ points: [{ date, value }] });
    expect(generalTrend([day("2026-12-21", 40)])).toEqual([]);
    expect(generalTrend([day("2026-12-14", 40), day("2026-12-21", 60)])).toEqual([]);
    expect(generalTrend([{ points: [{ date: "2026-12-21", value: 40 }, { date: "2026-12-23", value: 42 }] }])).toEqual([{ date: "2026-12-21", value: 0 }, { date: "2026-12-23", value: 5 }]);
  });
});

describe("totals", () => {
  it("counts sessions and work sets inside the range only", async () => {
    await train("2026-08-01", [[60, 10]]);
    await train("2026-12-21", [[60, 10], [60, 9]]);
    expect(await loadTotals(db, { today: TODAY, range: "4w" })).toEqual({ sessions: 1, sets: 2 });
    expect(await loadTotals(db, { today: TODAY, range: "all" })).toEqual({ sessions: 2, sets: 3 });
  });

  it("the finished overview adds up to the totals while a workout is open (REQ-SHARE-6)", async () => {
    await train("2026-12-21", [[60, 10], [60, 9]]);
    const open = await train(TODAY, [[60, 10]]);
    await db.table("workoutSession").update(open, { status: "IN_PROGRESS", finishedAt: null });
    const sets = async (finished: boolean) => (await loadOverview(db, { today: TODAY, range: "4w", finished })).flatMap((r) => r.days).reduce((n, d) => n + d.value, 0);
    expect([await sets(true), await sets(false)]).toEqual([(await loadTotals(db, { today: TODAY, range: "4w" })).sets, 3]);
  });

  it("each range has exactly its days, with today among them", async () => {
    for (const [days, date] of [[28, "2026-11-26"], [84, "2026-10-01"], [182, "2026-06-25"]] as const) {
      await train(date, [[60, 10]]);
      const before = new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
      await train(before, [[60, 10]]);
      expect(Math.round((Date.parse(TODAY) - Date.parse(date)) / 86_400_000) + 1).toBe(days);
    }
    const sessions = async (range: Range) => (await loadTotals(db, { today: TODAY, range })).sessions;
    expect([await sessions("4w"), await sessions("12w"), await sessions("6m"), await sessions("all")]).toEqual([1, 3, 5, 6]);
  });
});

describe("strength", () => {
  it("takes the best set of each session and respects the range", async () => {
    await train("2026-08-01", [[50, 10]]);
    await train("2026-12-01", [[60, 10], [60, 12]]);
    const input = { today: TODAY, exerciseId: null };
    expect((await loadStrength(db, { ...input, range: "12w" })).points).toEqual([{ date: "2026-12-01", value: 84 }]);
    expect((await loadStrength(db, { ...input, range: "all" })).points).toHaveLength(2);
    // Dos entrenos el mismo día son un punto, con el mejor de los dos.
    await train("2026-12-01", [[70, 10]]);
    expect((await loadStrength(db, { ...input, range: "12w" })).points).toEqual([{ date: "2026-12-01", value: 93.3 }]);
  });

  it("groups the choices by body part", async () => {
    await train("2026-12-01", [[60, 10]]);
    expect((await loadStrength(db, { today: TODAY, exerciseId: null, range: "12w" })).options).toEqual([{ id: bench, name: "Press", group: "CHEST" }]);
  });

  it("counts reps, not an estimated 1RM of zero, when only the body moves", async () => {
    const raise = await put("personalExercise", { scope: "PERSONAL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", defaultIncrement: null, archivedAt: null, name: "Piernas colgado", equipmentType: "BODYWEIGHT", bodyweightFactor: null, muscles: [{ muscle: "ABS", role: "PRIMARY" }] });
    await train("2026-12-01", [[0, 9], [0, 12]], raise);
    expect(await loadStrength(db, { today: TODAY, exerciseId: raise, range: "12w" })).toMatchObject({ exercise: { unit: "REPS" }, points: [{ value: 12 }], relative: [] });
    expect(await loadOverview(db, { today: TODAY, range: "12w" })).toMatchObject([{ unit: "REPS", days: [{ date: "2026-12-01", value: 2 }], points: [{ value: 12 }] }]);
  });

  it("asks for body weight when the exercise moves the body, then uses it", async () => {
    await train("2026-12-01", [[10, 5]], pullUp);
    const input = { today: TODAY, exerciseId: pullUp, range: "12w" as const };
    expect(await loadStrength(db, input)).toMatchObject({ needsBodyWeight: true, points: [] });
    await put("bodyWeightEntry", { localDate: "2026-12-01", weightKg: 75 });
    const strength = await loadStrength(db, input);
    expect(strength.points[0]!.value).toBeCloseTo(99.2, 1);
    expect(strength.relative[0]!.value).toBeCloseTo(1.32, 2);
    // Meses después, sin volver a pesarse: la línea sigue (REQ-WEIGH-1).
    await train("2027-02-20", [[10, 5]], pullUp);
    expect((await loadStrength(db, { ...input, today: "2027-02-20" })).points).toHaveLength(2);
  });
});

it("averages body weight over seven days and keeps the goal", async () => {
  await put("bodyWeightEntry", { localDate: "2026-12-10", weightKg: 80 });
  await put("bodyWeightEntry", { localDate: "2026-12-12", weightKg: 78 });
  await setGoal(db, 75);
  await setGoal(db, 74);
  const body = await loadBody(db, { today: TODAY, range: "4w" });
  expect(body.average.map((p) => p.value)).toEqual([80, 79]);
  expect(body.goal).toBe(74);
  expect(await db.table("weightGoal").count()).toBe(1);
  await setGoal(db, null);
  expect((await loadBody(db, { today: TODAY, range: "4w" })).goal).toBeNull();
});

it("counts one set for the primary muscle and half for the secondary, this week only", async () => {
  await train("2026-12-14", [[60, 10]]);
  await train("2026-12-21", [[60, 10], [60, 9]]);
  expect(await loadMuscles(db, { today: TODAY, range: "week" })).toEqual([{ muscle: "CHEST", sets: 2 }, { muscle: "TRICEPS", sets: 1 }]);
});

it("lists sessions newest first and correcting a set keeps its date", async () => {
  await train("2026-12-14", [[60, 10]]);
  const id = await train("2026-12-21", [[60, 10], [60, 9]]);
  const history = await loadHistory(db, { today: TODAY, range: "12w", limit: 1 });
  expect(history).toMatchObject({ total: 2, rows: [{ title: "Empuje", sets: 2, exercises: ["Press"], muscles: ["CHEST", "TRICEPS"] }] });
  const set = (await loadSession(db, id))!.groups[0]!.sets[1]!;
  await correctSet(db, set.id, { weight: 62.5, amount: 8 }, "2026-12-23T10:00:00.000Z", newId());
  expect((await loadSession(db, id))!.groups[0]!.sets[1]).toMatchObject({ id: set.id, weight: 62.5, reps: 8, performedAt: set.performedAt });
});

describe("profile", () => {
  it("keeps one open phase and leaves no zero-day phase when corrected the same day", async () => {
    await setPhase(db, "BULK", "2026-12-01");
    await setPhase(db, "CUT", TODAY);
    await setPhase(db, "MAINTAIN", TODAY);
    const rows = await db.table("bodyPhase").orderBy("startedOn").toArray();
    expect(rows.map((r) => [r.phase, r.endedOn])).toEqual([["BULK", "2026-12-22"], ["MAINTAIN", null]]);
  });

  it("ending a period early keeps the days that already happened", async () => {
    await savePeriod(db, "deloadPeriod", { id: newId(), startsOn: "2026-12-21", endsOn: "2026-12-27" });
    await endPeriod(db, "deloadPeriod", (await loadProfile(db, TODAY)).deload!, TODAY);
    expect(await db.table("deloadPeriod").toArray()).toMatchObject([{ startsOn: "2026-12-21", endsOn: "2026-12-22" }]);
    expect((await loadProfile(db, TODAY)).deload).toBeNull();
  });

  it("resuming a day keeps the rest of a longer pause (REQ-PROGRESS-6)", async () => {
    const spans = async (startsOn: string, endsOn: string) => {
      await db.table("pausePeriod").clear();
      await savePeriod(db, "pausePeriod", { id: newId(), startsOn, endsOn });
      await resumeDay(db, TODAY);
      return (await listPauses(db)).map((p) => [p.startsOn, p.endsOn]);
    };
    expect(await spans(TODAY, TODAY)).toEqual([]);
    expect(await spans(TODAY, "2026-12-25")).toEqual([["2026-12-24", "2026-12-25"]]);
    expect(await spans("2026-12-21", TODAY)).toEqual([["2026-12-21", "2026-12-22"]]);
    expect(await spans("2026-12-21", "2026-12-25")).toEqual([["2026-12-24", "2026-12-25"], ["2026-12-21", "2026-12-22"]]);
  });

  it("a pause keeps no reason, not even one written before (REQ-PROGRESS-6)", async () => {
    const id = newId();
    await put("pausePeriod", { id, startsOn: "2026-12-21", endsOn: "2026-12-27", reason: "ILLNESS" });
    await endPeriod(db, "pausePeriod", (await loadProfile(db, TODAY)).pause!, TODAY);
    expect(await db.table("pausePeriod").toArray()).toMatchObject([{ endsOn: "2026-12-22", reason: "OTHER" }]);
  });

  it("exports the person's data without the global catalogue", async () => {
    await db.table("exercise").put({ id: newId(), scope: "GLOBAL", name: "Sentadilla", clientUpdatedAt: "" });
    const { data } = (await exportData(db)) as { data: Record<string, unknown[]> };
    expect(data.exercise).toHaveLength(2);
    expect(data).not.toHaveProperty("outbox");
  });
});

it("met weeks follow the period and skip the paused ones", () => {
  const past = [
    { weekStart: "2026-06-01", met: true, paused: false }, { weekStart: "2026-11-30", met: true, paused: false },
    { weekStart: "2026-12-07", met: false, paused: true }, { weekStart: "2026-12-14", met: false, paused: false },
  ];
  expect(metWeeks(past, { today: "2026-12-22", range: "4w" })).toEqual({ met: 1, of: 2 });
  expect(metWeeks(past, { today: "2026-12-22", range: "all" })).toEqual({ met: 2, of: 3 });
});

it("the weight rate comes from what is visible, and needs two weeks", () => {
  expect(weeklyChange([{ date: "2026-12-01", value: 80 }, { date: "2026-12-08", value: 79.5 }, { date: "2026-12-15", value: 79 }])).toBe(-0.5);
  expect(weeklyChange([{ date: "2026-12-10", value: 80 }, { date: "2026-12-15", value: 79 }])).toBeNull();
  expect(weeklyChange([])).toBeNull();
});

it("the dashed projection stops at the goal date or after 4 weeks", () => {
  const last = { date: "2026-12-15", value: 78 };
  expect(projectionEnd(last, -0.5, "2026-12-29")).toEqual({ date: "2026-12-29", value: 77 });
  expect(projectionEnd(last, -0.5, "2027-06-01")).toEqual({ date: "2027-01-12", value: 76 });
  expect(projectionEnd(last, null, null)).toBeNull();
});

it("keeps only the sets of the last time of each exercise (REQ-SHARE-6)", async () => {
  await train("2026-12-10", [[60, 10], [60, 9]]);
  await train("2026-12-17", [[65, 8]]);
  await train("2026-12-12", [[0, 7]], pullUp);
  const last = await loadLastSets(db);
  expect(last.get(bench)!.map((s) => [s.weight, s.reps])).toEqual([[65, 8]]);
  expect(last.get(pullUp)!.map((s) => s.reps)).toEqual([7]);
});
