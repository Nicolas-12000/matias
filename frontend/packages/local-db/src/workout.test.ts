// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { newId, openDatabase, writeEntity, type MatiasDatabase, type WritableEntity } from "./index";
import { saveCheckIn } from "./check-in";
import { moveSession } from "./sessions";
import { acceptOffer, discardSession, loadWorkout, logSet, planWorkWeight, removeSet, skipWarmups, suggestsDeload, type LogSet } from "./workout";

const TODAY = "2026-12-21";
const at = (date: string, minute = 0) => `${date}T12:${String(minute).padStart(2, "0")}:00.000Z`;
const [ROUTINE, DAY, BENCH, PRESS, GYM] = [newId(), newId(), newId(), newId(), newId()];

let db: MatiasDatabase;
const put = (entity: WritableEntity, entityId: string, data: Record<string, unknown>) =>
  writeEntity(db, { opId: newId(), entity, entityId, data, now: at("2026-12-01") });

const exercise = (name: string, equipmentType: string, extra = {}) => ({
  scope: "PERSONAL", name, equipmentType, measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL",
  bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [{ muscle: "CHEST", role: "PRIMARY" }, { muscle: "TRICEPS", role: "SECONDARY" }], ...extra,
});
const planned = (exerciseId: string, position: number, extra = {}) => ({
  routineDayId: DAY, exerciseId, position, sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true, ...extra,
});

async function pastSession(date: string, exerciseId: string, sets: Array<[number, number]>, extra = {}) {
  const id = newId();
  await put("workoutSession", id, {
    routineDayId: DAY, localDate: date, startedAt: at(date), finishedAt: at(date, 50), gymId: null, status: "COMPLETED", incompleteReason: null, ...extra,
  });
  for (const [i, [weight, reps]] of sets.entries()) {
    await put("setEntry", newId(), {
      sessionId: id, exerciseId, setNumber: i + 1, side: null, weight, unit: "KG", reps, durationSeconds: null, performedAt: at(date, i + 1), isWarmup: false,
    });
  }
}

const load = (gymId: string | null = null) => loadWorkout(db, { today: TODAY, routineDayId: DAY, gymId });
const log = (over: Partial<LogSet> = {}) =>
  logSet(db, {
    opId: newId(), sessionOpId: newId(), sessionId: newId(), setId: newId(), now: at(TODAY), localDate: TODAY, routineDayId: DAY, gymId: null,
    exerciseId: BENCH, setNumber: 1, side: null, weight: 65, unit: "KG", amount: 8, measure: "REPS", isWarmup: false, ...over,
  });

beforeEach(async () => {
  db = openDatabase(`matias-${newId()}`, { queueOperations: false });
  await put("routine", ROUTINE, { name: "Mi rutina", visibility: "PRIVATE", copiedFromId: null, isActive: true, startedOn: "2026-10" });
  await put("routineDay", DAY, { routineId: ROUTINE, dayOfWeek: 1, kind: "WORKOUT", title: "Upper A" });
  await put("personalExercise", BENCH, exercise("Press de banca", "BARBELL"));
  await put("personalExercise", PRESS, exercise("Press en máquina", "MACHINE"));
  await put("routineExercise", newId(), planned(PRESS, 1));
  await put("routineExercise", newId(), planned(BENCH, 0));
});
afterEach(() => db.delete());

describe("fatigue across the routine (REQ-ENG-6, REQ-ENG-7)", () => {
  it("suggests a deload when several exercises stopped moving, and not before", async () => {
    const third = newId();
    await put("personalExercise", third, exercise("Remo", "BARBELL"));
    await put("routineExercise", newId(), planned(third, 2));
    for (const id of [BENCH, PRESS, third]) for (const date of ["2026-12-11", "2026-12-15"]) await pastSession(date, id, [[60, 10], [60, 9], [60, 8]]);
    expect(await suggestsDeload(db, { today: TODAY, gymId: null })).toBe(false);
    for (const id of [BENCH, PRESS, third]) await pastSession("2026-12-19", id, [[60, 10], [60, 9], [60, 8]]);
    expect(await suggestsDeload(db, { today: TODAY, gymId: null })).toBe(true);
    // Con más años, tres sesiones iguales todavía no dicen nada (REQ-AGE).
    expect(await suggestsDeload(db, { today: TODAY, gymId: null, ageBand: "FROM_60" })).toBe(false);
  });

  it("asks to repeat the weight after a session that fell much more than usual", async () => {
    await pastSession("2026-12-12", BENCH, [[60, 10], [60, 10], [60, 9]]);
    await pastSession("2026-12-15", BENCH, [[60, 10], [60, 10], [60, 10]]);
    await pastSession("2026-12-18", BENCH, [[60, 11], [60, 8], [60, 6]]);
    expect((await load())[0]!.alerts.map((a) => a.code)).toEqual(["HOLD_TODAY"]);
  });
});

describe("age of the routine (REQ-ROUTINE-11 to 13)", () => {
  const start = (startedOn: string | null) => put("routine", ROUTINE, { name: "Mi rutina", visibility: "PRIVATE", copiedFromId: null, isActive: true, startedOn });
  const flat = async (dates: string[]) => { for (const date of dates) await pastSession(date, BENCH, [[60, 10], [60, 9], [60, 8]]); };

  it("the first three weeks do not count toward a stall, and saying it started before does", async () => {
    await flat(["2026-12-11", "2026-12-15", "2026-12-19"]);
    await start(null);
    expect((await load())[0]!.target.reason).toBe("HOLD");
    await start("2026-10");
    expect((await load())[0]!.target.reason).toBe("STALL");
  });

  it("after twelve weeks a lasting stall suggests a variation instead of a reset", async () => {
    await flat(["2026-12-10", "2026-12-13", "2026-12-16", "2026-12-19"]);
    expect((await load())[0]!.target.offer).toMatchObject({ kind: "RESET" });
    await start("2026-08");
    expect((await load())[0]!.target.offer).toEqual({ kind: "CHANGE_STIMULUS" });
  });
});

describe("loadWorkout", () => {
  it("orders exercises and starts a new one without a weight, inside the range", async () => {
    const [bench, press] = await load();
    expect([bench!.name, press!.name]).toEqual(["Press de banca", "Press en máquina"]);
    expect(bench!.target.reason).toBe("FIRST_TIME");
    expect(bench!.rows.map((r) => [r.weight, r.goal])).toEqual([[null, 8], [null, 8], [null, 8]]);
  });

  it("suggests the increase with the typical bar profile, shows the previous sets and the warmups (P1)", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 12], [60, 12]]);
    const [bench] = await load();
    expect(bench!.target.reason).toBe("INCREASE");
    expect(bench!.rows.map((r) => [r.weight, r.goal])).toEqual([[65, 8], [65, 8], [65, 8]]);
    expect(bench!.rows[0]!.previous).toEqual({ weight: 60, unit: "KG", amount: 12 });
    expect(bench!.warmups.map((w) => [w.weight, w.goal])).toEqual([[25, 8], [40, 5], [50, 3]]);
  });

  it("a tired day holds the weight, and changing the answer changes the suggestion (P46)", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await saveCheckIn(db, TODAY, "TIRED");
    expect((await load())[0]!.target.reason).toBe("HOLD");
    await saveCheckIn(db, TODAY, "NORMAL");
    expect((await load())[0]!.target.reason).toBe("INCREASE");
  });

  it("calibrates the next set of a first session (P22)", async () => {
    await log({ weight: 40, amount: 15 });
    const [bench] = await load();
    expect(bench!.target.reason).toBe("FIRST_TIME");
    expect(bench!.reason).toBe("CALIBRATING");
    expect(bench!.rows.map((r) => r.weight)).toEqual([40, 45, 45]);
  });

  it("pending sets follow a weight the person changed, saved ones keep theirs", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await log({ weight: 60, amount: 10 });
    const [bench] = await load();
    expect(bench!.rows.map((r) => r.weight)).toEqual([60, 60, 60]);
    expect(bench!.rows[0]!.saved).toMatchObject({ weight: 60, amount: 10 });
  });

  it("a staged increase is not a change made by the person (P2)", async () => {
    await pastSession("2026-12-14", BENCH, [[40, 12], [40, 12], [40, 12]]);
    await log({ weight: 45, amount: 8 });
    expect((await load())[0]!.rows.map((r) => r.weight)).toEqual([45, 40, 40]);
  });

  it("an exercise left unfinished does not decide the progression (P32)", async () => {
    await pastSession("2026-12-10", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await pastSession("2026-12-14", BENCH, [[60, 5]], { status: "INCOMPLETE" });
    expect((await load())[0]!.target.reason).toBe("INCREASE");
  });

  it("a new exercise starts in the unit of its gym", async () => {
    await put("gym", GYM, { name: "Gym en libras", unit: "LB", isDefault: false });
    expect((await load(GYM)).map((e) => e.unit)).toEqual((await load(GYM)).map(() => "LB"));
    expect((await load())[0]!.unit).toBe("KG");
  });

  it("a machine from another gym gives a lighter reference and names that gym (P38)", async () => {
    await put("gym", GYM, { name: "Gym viaje", unit: "KG", isDefault: false });
    await pastSession("2026-12-14", PRESS, [[100, 10], [100, 10], [100, 10]]);
    const press = (await load(GYM))[1]!;
    expect(press.target.reason).toBe("NEW_GYM_REFERENCE");
    expect(press.rows[0]!.weight).toBe(85);
    expect(press.elsewhere).toEqual({ weight: 100, gymName: null });
  });

  it("asks once for the jump of a machine that is ready to go up (case 4)", async () => {
    await pastSession("2026-12-14", PRESS, [[80, 12], [80, 12], [80, 12]]);
    expect((await load())[1]!.needsIncrement).toBe(true);
    await put("exerciseSettings", newId(), { exerciseId: PRESS, gymId: null, unit: "KG", increment: 5, barWeight: null });
    const press = (await load())[1]!;
    expect([press.needsIncrement, press.rows[0]!.weight]).toEqual([false, 85]);
  });

  it("changing the unit converts the work weight and keeps the past untouched (P47)", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 10], [60, 10], [60, 10]]);
    await put("gym", GYM, { name: "Mi gimnasio", unit: "KG", isDefault: true });
    await put("equipmentProfile", newId(), { gymId: GYM, equipmentType: "BARBELL", unit: "LB", barWeight: 45, plates: [2.5, 5, 10, 25, 35, 45], rack: [], addedLoads: [] });
    await put("exerciseSettings", newId(), { exerciseId: BENCH, gymId: null, unit: "LB", increment: null, barWeight: null });
    const [bench] = await load();
    expect(bench!.target.reason).toBe("HOLD");
    expect(bench!.rows[0]).toMatchObject({ weight: 130, previous: { weight: 60, unit: "KG" } });
  });

  it("an exercise can use its own bar: plates, warmups and jumps start from it (REQ-GYM-10)", async () => {
    await pastSession("2026-12-14", BENCH, [[30, 12], [30, 12], [30, 12]]);
    await put("exerciseSettings", newId(), { exerciseId: BENCH, gymId: null, unit: "KG", increment: null, barWeight: 10 });
    const [bench] = await load();
    expect(bench!.profile).toMatchObject({ barWeight: 10, plates: [2.5, 5, 10, 15, 20] });
    expect(bench!.rows[0]!.weight).toBe(35);
    expect(bench!.warmups[0]!.weight).toBeLessThan(20);
    expect(bench!.warmups[0]!.weight).toBeGreaterThanOrEqual(10);
  });

  it("a unilateral exercise has one row per side", async () => {
    const id = newId();
    await put("personalExercise", id, exercise("Remo a una mano", "DUMBBELL", { laterality: "UNILATERAL" }));
    await put("routineExercise", newId(), planned(id, 2, { sets: 2 }));
    expect((await load())[2]!.rows.map((r) => [r.setNumber, r.side])).toEqual([[1, "LEFT"], [1, "RIGHT"], [2, "LEFT"], [2, "RIGHT"]]);
  });
});

describe("logging", () => {
  it("the first set opens the session; a second tap leaves one set and one session", async () => {
    await Promise.all([log(), log()]);
    expect(await db.table("workoutSession").count()).toBe(1);
    expect(await db.table("setEntry").count()).toBe(1);
  });

  it("skips the warmups for today and brings them back (REQ-WARM-9)", async () => {
    const before = (await load())[0]!;
    await skipWarmups(db, TODAY, BENCH, true);
    const skipped = (await load())[0]!;
    expect([skipped.warmupsSkipped, skipped.asksWorkWeight, skipped.warmups]).toEqual([true, false, []]);
    await skipWarmups(db, TODAY, BENCH, false);
    expect((await load())[0]!.asksWorkWeight).toBe(before.asksWorkWeight);
  });

  it("rests what the routine says, and at most a minute after a warmup (REQ-REST)", async () => {
    expect((await load())[0]!.rest).toEqual({ work: 120, warmup: 60 });
    await db.table("routineExercise").toCollection().modify({ restSeconds: 45 });
    expect((await load())[0]!.rest).toEqual({ work: 45, warmup: 45 });
  });

  it("warmups marked done are stored apart and do not fill work sets (P44)", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await log({ isWarmup: true, weight: 25, amount: 8 });
    const [bench] = await load();
    expect(bench!.warmups[0]!.saved).toMatchObject({ weight: 25, amount: 8 });
    expect(bench!.rows.every((r) => r.saved === null)).toBe(true);
  });

  it("seconds are stored as duration", async () => {
    await log({ measure: "SECONDS", weight: 0, amount: 40 });
    expect((await db.table("setEntry").toArray())[0]).toMatchObject({ reps: null, durationSeconds: 40 });
  });

  it("removing the only set allows discarding; with sets it is refused", async () => {
    await log();
    const session = (await db.table("workoutSession").toArray())[0];
    expect(await discardSession(db, session.id, at(TODAY, 5), newId())).toBe(false);
    await removeSet(db, (await db.table("setEntry").toArray())[0].id, at(TODAY, 5), newId());
    expect(await discardSession(db, session.id, at(TODAY, 5), newId())).toBe(true);
    expect((await db.table("workoutSession").get(session.id)).status).toBe("DISCARDED");
  });
});

describe("choices for today", () => {
  it("a lower weight applies only after the person accepts it", async () => {
    await pastSession("2026-12-07", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await pastSession("2026-12-10", BENCH, [[65, 6], [65, 6], [65, 6]]);
    await pastSession("2026-12-14", BENCH, [[65, 6], [65, 6], [65, 6]]);
    const before = (await load())[0]!;
    expect([before.target.reason, before.rows[0]!.weight, before.offerAccepted]).toEqual(["FAILED_JUMP", 65, false]);
    await acceptOffer(db, TODAY, BENCH);
    const after = (await load())[0]!;
    expect([after.rows[0]!.weight, after.rows[0]!.goal, after.offerAccepted]).toEqual([60, 12, true]);
  });

  it("a session with only warm-ups is discarded, not counted as trained (REQ-WARM-5)", async () => {
    await log({ isWarmup: true, weight: 25, amount: 8 });
    const open = await db.table("workoutSession").where("status").equals("IN_PROGRESS").first();
    expect(await discardSession(db, open.id, at(TODAY, 5), newId())).toBe(true);
    expect((await db.table("workoutSession").get(open.id)).status).toBe("DISCARDED");
  });

  it("without a known weight it is asked first, and the warm-ups come from it (REQ-WARM-6)", async () => {
    const before = (await load())[0]!;
    expect([before.asksWorkWeight, before.warmups, before.rows[0]!.weight]).toEqual([true, [], null]);
    await planWorkWeight(db, TODAY, BENCH, 60, "KG");
    const after = (await load())[0]!;
    expect([after.asksWorkWeight, after.rows.map((r) => r.weight)]).toEqual([false, after.rows.map(() => 60)]);
    expect(after.warmups.length).toBeGreaterThan(0);
    expect(await db.table("setEntry").count()).toBe(0);
  });

  it("a warm-up already done stays when the ramp gets shorter", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 12], [60, 12]]);
    await log({ isWarmup: true, setNumber: 4, weight: 30, amount: 8 });
    const { warmups } = (await load())[0]!;
    expect(warmups.map((w) => [w.setNumber, w.saved !== null])).toEqual([[1, false], [2, false], [3, false], [4, true]]);
  });
});

describe("exercises that also move the body (REQ-WARM-12)", () => {
  it("the last weigh-in decides the warm-ups, which can be saved without added weight", async () => {
    const dips = newId();
    await put("personalExercise", dips, exercise("Fondos", "BODYWEIGHT", { bodyweightFactor: 1 }));
    await put("routineExercise", newId(), planned(dips, 2, { warmupSets: 3 }));
    await put("bodyWeightEntry", newId(), { localDate: "2026-12-20", weightKg: 75 });
    await pastSession("2026-12-14", dips, [[40, 10], [40, 10], [40, 10]]);
    expect((await load())[2]!.warmups.map((w) => [w.weight, w.goal])).toEqual([[0, 5], [17.5, 3]]);
    await log({ exerciseId: dips, isWarmup: true, weight: 0, amount: 5 });
    expect((await load())[2]!.warmups[0]!.saved?.weight).toBe(0);
  });
});

describe("pauses and deload weeks never spoil the progression", () => {
  const three = (weight: number, reps: number) => Array.from({ length: 3 }, (): [number, number] => [weight, reps]);
  const bench = async () => (await load())[0]!;

  it("coming back starts lighter, and after a good day the weight of before returns", async () => {
    await pastSession("2026-11-23", BENCH, three(60, 10));
    const back = await bench();
    expect([back.reason, back.rows.map((r) => r.weight)]).toEqual(["RETURN_AFTER_BREAK", [50, 50, 50]]);
    await pastSession("2026-12-18", BENCH, three(50, 10));
    const next = await bench();
    expect([next.reason, next.rows.map((r) => r.weight)]).toEqual(["HOLD", [60, 60, 60]]);
  });

  it("a pause written down lowers nothing by itself", async () => {
    await pastSession("2026-12-10", BENCH, three(60, 10));
    const before = await bench();
    await put("pausePeriod", newId(), { startsOn: "2026-12-11", endsOn: "2026-12-20", reason: "TRAVEL" });
    expect((await bench()).target).toEqual(before.target);
  });

  it("the light week does not count, and the normal one goes on where it was", async () => {
    await pastSession("2026-12-10", BENCH, three(60, 12));
    const before = await bench();
    expect(before.reason).toBe("INCREASE");
    await put("deloadPeriod", newId(), { startsOn: "2026-12-13", endsOn: "2026-12-19" });
    await pastSession("2026-12-17", BENCH, [[60, 8], [60, 8]]);
    expect((await bench()).target).toEqual(before.target);
  });

  it("the level of before a break does not read as fatigue afterwards", async () => {
    for (const date of ["2026-10-20", "2026-10-23", "2026-10-26", "2026-10-29"]) await pastSession(date, BENCH, three(60, 10));
    for (const [date, reps] of [["2026-12-10", 6], ["2026-12-13", 8], ["2026-12-16", 9]] as const) await pastSession(date, BENCH, three(50, reps));
    expect((await bench()).alerts.map((a) => a.code)).not.toContain("HOLD_TODAY");
  });
});

describe("a workout logged later moves to its day (REQ-SESSION-8)", () => {
  it("takes its sets along, keeps the hour and never goes to the future", async () => {
    await pastSession("2026-12-16", BENCH, [[60, 12], [60, 10]]);
    await pastSession("2026-12-15", BENCH, [[55, 12], [55, 10]]);
    const wednesday = (await db.table("workoutSession").where("localDate").equals("2026-12-16").first()) as { id: string };
    const move = (date: string) => moveSession(db, wednesday.id, date, TODAY, at(TODAY), newId);
    expect([await move("2026-12-22"), await move("")]).toEqual([false, false]);
    expect(await move("2026-12-14")).toBe(true);
    expect(await db.table("workoutSession").get(wednesday.id)).toMatchObject({ localDate: "2026-12-14", startedAt: at("2026-12-14"), finishedAt: at("2026-12-14", 50) });
    const sets = await db.table("setEntry").where("sessionId").equals(wednesday.id).toArray();
    expect(sets.map((s) => s.performedAt).sort()).toEqual([at("2026-12-14", 1), at("2026-12-14", 2)]);
    // Ahora el del martes es el último: de él sale lo que sigue.
    expect((await load())[0]!.context.history.map((s) => s.localDate)).toEqual(["2026-12-15", "2026-12-14"]);
  });

  it("an open workout does not move", async () => {
    const id = await log();
    expect(await moveSession(db, id, "2026-12-14", TODAY, at(TODAY), newId)).toBe(false);
  });
});

describe("records", () => {
  it("marks the set that beats every earlier session, and follows a correction", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 12], [60, 10], [60, 9]]);
    expect((await load())[0]!.record).toBeNull();
    const setId = newId();
    await log({ setId, weight: 65, amount: 10 });
    expect((await load())[0]!.record).toEqual({
      setIds: [setId], setNumber: 1, best: { weight: 65, unit: "KG", amount: 10 }, previous: { weight: 60, unit: "KG", amount: 12 },
    });
    await removeSet(db, setId, at(TODAY, 5), newId());
    expect((await load())[0]!.record).toBeNull();
  });

  it("compares pounds with kilos by their real load", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 10]]);
    await log({ weight: 130, unit: "LB", amount: 10 });
    expect((await load())[0]!.record).toBeNull();
    await log({ weight: 135, unit: "LB", amount: 10, setNumber: 2 });
    expect((await load())[0]!.record?.setNumber).toBe(2);
  });

  it("does not compare a machine with the one of another gym", async () => {
    await put("gym", GYM, { name: "Viaje", unit: "KG", isDefault: false });
    await pastSession("2026-12-14", PRESS, [[40, 10]], { gymId: GYM });
    await log({ exerciseId: PRESS, weight: 60, amount: 10 });
    expect((await load())[1]!.record).toBeNull();
  });

  it("still knows the records of the session that just finished", async () => {
    await pastSession("2026-12-14", BENCH, [[60, 10]]);
    const sessionId = await log({ weight: 65, amount: 10 });
    const session = (await db.table("workoutSession").get(sessionId))!;
    await db.table("workoutSession").put({ ...session, status: "COMPLETED", finishedAt: at(TODAY, 30) });
    const [bench] = await loadWorkout(db, { today: TODAY, routineDayId: DAY, gymId: null, finished: session });
    expect(bench!.record?.best.weight).toBe(65);
    expect((await load())[0]!.record).toBeNull();
  });
});
