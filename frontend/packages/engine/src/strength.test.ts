// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  bodyWeightLookup,
  bodyWeightTrend,
  computeLongestStreak,
  computeStreak,
  computeWeekWithPauses,
  computeWeeklyAdherence,
  effectiveLoad,
  evaluateBodyPhase,
  loadKind,
  muscleProgress,
  relativeStrength,
  strengthChangeSince,
  strengthNumbers,
  strengthVerdict,
  weeklyEffectiveSets, expectedBodyWeight, reviewedExpectedWeight, phaseWeightPace, weeklyRange, DEFAULT_PACE, type PacePreferences, levelFromTraining
} from "./strength";
import { estimateOneRepMax } from "./warmup";
import { addDays } from "./session";
import type { PauseSpan, RoutineExerciseConfig, SessionResult } from "./types";

const config = (over: Partial<RoutineExerciseConfig> = {}): RoutineExerciseConfig => ({
  exerciseId: "e1",
  sets: 3,
  repRange: { min: 8, max: 12 },
  setScheme: "STRAIGHT",
  backoffPercent: 10,
  warmupEnabled: true,
  equipmentType: "BARBELL",
  measure: "REPS",
  loadDirection: "ADDED",
  laterality: "BILATERAL",
  bodyweightFactor: null,
  ...over,
});

/** Un registro por día, de `from` hacia adelante. */
const daily = (from: string, weights: number[]) =>
  weights.map((weightKg, i) => ({
    localDate: new Date(Date.parse(`${from}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10),
    weightKg,
  }));

describe("effective load and relative strength", () => {
  it("case 24: pull-ups with factor 1.0, body weight 75, 10 added x 5", () => {
    const c = config({ bodyweightFactor: 1, equipmentType: "BODYWEIGHT" });
    const load = effectiveLoad(c, 10, 75);
    expect(load).toBe(85);
    const oneRepMax = estimateOneRepMax(load!, 5);
    expect(oneRepMax).toBeCloseTo(99.2, 1);
    expect(relativeStrength(oneRepMax, 75)).toBeCloseTo(1.32, 2);
  });

  it("assisted exercises subtract the assistance", () => {
    const c = config({ bodyweightFactor: 0.8, loadDirection: "ASSISTED" });
    expect(effectiveLoad(c, 20, 80)).toBe(44);
  });

  it("without factor the load is the weight, even with no body weight", () => {
    expect(effectiveLoad(config(), 80, null)).toBe(80);
  });

  it("needs body weight when the exercise moves it", () => {
    expect(effectiveLoad(config({ bodyweightFactor: 1 }), 10, null)).toBeNull();
  });
});

describe("strength numbers (REQ-ENG-1)", () => {
  it("worked example: weight 100 to 70, bench 70 to 60", () => {
    const before = strengthNumbers(70, 100);
    const after = strengthNumbers(60, 70);
    expect((after.absolute / before.absolute - 1) * 100).toBeCloseTo(-14.3, 1);
    expect((after.simple / before.simple - 1) * 100).toBeCloseTo(22.4, 1);
    expect((after.adjusted / before.adjusted - 1) * 100).toBeCloseTo(9, 0);
  });

  it("verdict in a cut looks at the adjusted number", () => {
    const before = strengthNumbers(70, 100);
    const after = strengthNumbers(60, 70);
    expect(strengthVerdict("CUT", before, after)).toBe("IMPROVING");
  });

  it("verdict in a bulk flags weight rising with absolute strength not rising", () => {
    expect(strengthVerdict("BULK", strengthNumbers(100, 80), strengthNumbers(100, 85))).toBe("WEIGHT_UP_STRENGTH_FLAT");
    expect(strengthVerdict("BULK", strengthNumbers(100, 80), strengthNumbers(105, 85))).toBe("IMPROVING");
  });

  it("verdict with no phase or in maintenance looks at absolute", () => {
    expect(strengthVerdict(null, strengthNumbers(100, 80), strengthNumbers(90, 70))).toBe("DECLINING");
    expect(strengthVerdict("MAINTAIN", strengthNumbers(100, 80), strengthNumbers(100.5, 80))).toBe("HELD");
  });
});

describe("strengthChangeSince", () => {
  const sessions: SessionResult[] = [
    { localDate: "2026-12-10", sets: [{ setNumber: 1, weight: 90, reps: 8 }] },
    { localDate: "2026-12-01", sets: [{ setNumber: 1, weight: 100, reps: 8 }] },
  ];
  it("is the percent change of the best estimated 1RM since the date", () => {
    expect(strengthChangeSince(sessions, config(), "2026-12-01")).toBeCloseTo(-10, 0);
  });
  it("is null with fewer than two sessions in the window", () => {
    expect(strengthChangeSince(sessions, config(), "2026-12-05")).toBeNull();
  });
});

describe("bodyWeightLookup", () => {
  const at = bodyWeightLookup([
    { localDate: "2026-12-10", weightKg: 78 }, { localDate: "2026-10-01", weightKg: 80 }, { localDate: "2026-12-08", weightKg: 79 },
  ]);
  it("averages the week that ends on the last weigh-in, however old it is", () => {
    expect(at("2026-12-10")).toBe(78.5);
    expect(at("2027-05-01")).toBe(78.5);
    expect(at("2026-12-07")).toBe(80);
  });
  it("uses the first later weigh-in when there is none before, and null without any", () => {
    expect(at("2026-01-01")).toBe(80);
    expect(bodyWeightLookup([])("2026-12-10")).toBeNull();
  });
});

describe("bodyWeightTrend", () => {
  const weekly = (weights: number[]) => weights.map((weightKg, i) => ({ localDate: `2026-12-${String(1 + i * 7).padStart(2, "0")}`, weightKg }));

  it("has no rate with fewer than 3 weigh-ins or less than 14 days between them", () => {
    expect(bodyWeightTrend(weekly([80, 79]), 75, "2026-12-08").weeklyChangeKg).toBeNull();
    const t = bodyWeightTrend(daily("2026-12-12", [80, 79, 78, 77, 76]), 75, "2026-12-16");
    expect(t.weeklyChangePercent).toBeNull();
    expect(t.projectedGoalDate).toBeNull();
  });

  it("one weigh-in a week is enough for the rate and the date of the goal", () => {
    const t = bodyWeightTrend(weekly([80, 79, 78]), 75, "2026-12-15");
    expect(t.weeklyChangeKg).toBeCloseTo(-1, 2);
    expect(t.weeklyChangePercent).toBeCloseTo(-1.27, 2);
    expect(t.projectedGoalDate).toBe("2027-01-05"); // 3 kg a 1 kg por semana
  });

  it("projects nothing when the trend goes against the goal or stands still", () => {
    expect(bodyWeightTrend(weekly([78, 79, 80]), 75, "2026-12-15").projectedGoalDate).toBeNull();
    expect(bodyWeightTrend(weekly([78, 78, 78]), 75, "2026-12-15").projectedGoalDate).toBeNull();
  });
});

describe("evaluateBodyPhase", () => {
  const trend = (current: number | null, previous: number | null) => ({
    averageKg: 80,
    weeklyChangeKg: null,
    weeklyChangePercent: current,
    previousWeeklyChangePercent: previous,
    projectedGoalDate: null,
  });

  it("case 22: cut, -1.3 % two weeks in a row, median strength drop 7 %", () => {
    const alerts = evaluateBodyPhase("CUT", trend(-1.3, -1.3), [-5, -7, -9]);
    expect(alerts.map((a) => a.code)).toEqual(["FAST_LOSS_WITH_STRENGTH_DROP"]);
  });

  it("case 23: -0.7 % a week is not fast", () => {
    expect(evaluateBodyPhase("CUT", trend(-0.7, -0.7), [-7, -7, -7])).toEqual([]);
  });

  it("needs two weeks above the pace, strength falling and a cut", () => {
    expect(evaluateBodyPhase("CUT", trend(-1.3, -0.5), [-7])).toEqual([]);
    expect(evaluateBodyPhase("CUT", trend(-1.3, -1.3), [-2, -1, 0])).toEqual([]);
    expect(evaluateBodyPhase("BULK", trend(-1.3, -1.3), [-7])).toEqual([]);
    expect(evaluateBodyPhase("CUT", trend(null, null), [-7])).toEqual([]);
  });
});

describe("adherence and streak", () => {
  it("case 25: five planned days, trained Mon, Tue, Thu, Sat and Sun", () => {
    const dates = ["2026-12-14", "2026-12-15", "2026-12-17", "2026-12-19", "2026-12-20"];
    expect(computeWeeklyAdherence(5, dates, "2026-12-14")).toEqual({ done: 5, planned: 5, met: true });
  });

  it("ignores sessions of other weeks and counts a day once", () => {
    const dates = ["2026-12-13", "2026-12-14", "2026-12-14", "2026-12-21"];
    expect(computeWeeklyAdherence(3, dates, "2026-12-14")).toEqual({ done: 1, planned: 3, met: false });
    // Sin días de entreno en el plan no hay nada que cumplir: la racha no crece sola.
    expect(computeWeeklyAdherence(0, [], "2026-12-14").met).toBe(false);
  });

  it("case 26: met, met, paused, met gives a streak of 3", () => {
    const weeks = [
      { weekStart: "2026-11-23", met: true, paused: false },
      { weekStart: "2026-11-30", met: true, paused: false },
      { weekStart: "2026-12-07", met: false, paused: true },
      { weekStart: "2026-12-14", met: true, paused: false },
    ];
    expect(computeStreak(weeks, "2026-12-21")).toBe(3);
  });

  it("case 27: the current week never breaks the streak", () => {
    const weeks = [
      { weekStart: "2026-12-07", met: true, paused: false },
      { weekStart: "2026-12-14", met: true, paused: false },
      { weekStart: "2026-12-21", met: false, paused: false },
    ];
    expect(computeStreak(weeks, "2026-12-21")).toBe(2);
  });

  it("an unmet past week breaks it", () => {
    const weeks = [
      { weekStart: "2026-12-07", met: true, paused: false },
      { weekStart: "2026-12-14", met: false, paused: false },
    ];
    expect(computeStreak(weeks, "2026-12-21")).toBe(0);
  });
});

describe("muscle statistics", () => {
  it("weekly effective sets: primary 1, secondary 0.5", () => {
    const muscles = new Map([
      ["bench", [{ muscle: "CHEST" as const, role: "PRIMARY" as const }, { muscle: "TRICEPS" as const, role: "SECONDARY" as const }]],
    ]);
    const sets = weeklyEffectiveSets([{ exerciseId: "bench" }, { exerciseId: "bench" }, { exerciseId: "unknown" }], muscles);
    expect(sets.get("CHEST")).toBe(2);
    expect(sets.get("TRICEPS")).toBe(1);
    expect(sets.size).toBe(2);
  });

  it("muscle progress is the median change of its primary exercises", () => {
    const changes = new Map([["a", 10], ["b", 2], ["c", 6], ["d", 40]]);
    const primary = new Map<string, "CHEST" | "BACK">([["a", "CHEST"], ["b", "CHEST"], ["c", "CHEST"], ["d", "BACK"]]);
    const progress = muscleProgress(changes, primary);
    expect(progress.get("CHEST")).toBe(6);
    expect(progress.get("BACK")).toBe(40);
  });
});

describe("expectedBodyWeight (REQ-WEIGH-7)", () => {
  const start = { date: "2026-10-01", kg: 80 };
  it("follows the middle of the phase rate, with a band", () => {
    expect(expectedBodyWeight(start, "CUT", "2026-10-29", null)).toEqual({ kg: 77.6, minKg: 76, maxKg: 79.2 });
    expect(expectedBodyWeight(start, "BULK", "2026-10-29", null).kg).toBe(81.2);
    expect(expectedBodyWeight(start, "MAINTAIN", "2026-12-01", null).kg).toBe(80);
  });

  it("stops at the goal", () => {
    expect(expectedBodyWeight(start, "CUT", "2027-03-01", 76).kg).toBe(76);
    expect(expectedBodyWeight(start, "BULK", "2027-03-01", 84).kg).toBe(84);
  });
});

describe("reviewedExpectedWeight (REQ-WEIGH-7)", () => {
  const entries = [{ localDate: "2026-10-01", weightKg: 80 }, { localDate: "2026-10-29", weightKg: 79 }, { localDate: "2026-11-05", weightKg: 78 }];
  const at = (date: string, list = entries) => reviewedExpectedWeight(list, "2026-10-01", "CUT", date, "2026-11-10", null)!;

  it("restarts from the real weight every four weeks", () => {
    expect([at("2026-10-22").since, at("2026-10-22").kg]).toEqual(["2026-10-01", 78.2]);
    expect([at("2026-10-29").since, at("2026-10-29").kg]).toEqual(["2026-10-29", 79]);
  });

  it("never rewrites the past when new weigh-ins arrive", () => {
    expect(at("2026-10-22", [...entries, { localDate: "2026-11-09", weightKg: 70 }])).toEqual(at("2026-10-22"));
  });

  it("does not review ahead of today", () => {
    expect(at("2027-01-15").since).toBe("2026-10-29");
    expect(reviewedExpectedWeight([], "2026-10-01", "CUT", "2026-10-22", "2026-11-10", null)).toBeNull();
  });
});

describe("phaseWeightPace (REQ-WEIGH-8)", () => {
  const START = "2026-11-01";
  const day = (i: number) => new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
  /** Un pesaje diario desde que empezó la fase, subiendo `kgPerWeek`. */
  const line = (days: number, kgPerWeek = 0) => Array.from({ length: days }, (_, i) => ({ localDate: day(i), weightKg: 70 + (kgPerWeek * i) / 7 }));
  const pace = (entries: Array<{ localDate: string; weightKg: number }>, phase: "BULK" | "CUT" | "MAINTAIN", startedOn = START, prefs: PacePreferences = DEFAULT_PACE) =>
    phaseWeightPace(entries, phase, startedOn, prefs, entries.at(-1)!.localDate);

  it.each([["BULK", 0.175, 0.35], ["CUT", -0.7, -0.35], ["MAINTAIN", -0.175, 0.175]] as const)("%s at 70 kg", (phase, from, to) => {
    const range = weeklyRange(phase, DEFAULT_PACE, 70);
    expect([(range.from * 70) / 100, (range.to * 70) / 100].map((kg) => Math.round(kg * 1000) / 1000)).toEqual([from, to]);
  });

  it("an advanced level only narrows the bulk", () => {
    expect(weeklyRange("BULK", { ...DEFAULT_PACE, level: "ADVANCED" }, 70)).toMatchObject({ from: 0.1, to: 0.25 });
    expect(weeklyRange("CUT", { ...DEFAULT_PACE, level: "ADVANCED" }, 70)).toEqual(weeklyRange("CUT", { ...DEFAULT_PACE, level: "BEGINNER" }, 70));
  });

  it("projects 4 weeks as a range", () => {
    expect(pace(line(22), "BULK")).toMatchObject({ state: "BELOW", averageKg: 70, projection: { minKg: 70.7, maxKg: 71.4 } });
  });

  it.each([
    ["BULK", 0.26, "IN_RANGE"], ["BULK", 0.1, "BELOW"], ["BULK", 0.6, "ABOVE"], ["BULK", -0.2, "LOSING"],
    ["CUT", -0.5, "IN_RANGE"], ["CUT", -0.2, "SLOW"], ["CUT", -1, "FAST"], ["CUT", 0.2, "GAINING"],
    ["MAINTAIN", 0, "IN_RANGE"], ["MAINTAIN", 0.4, "GAINING"], ["MAINTAIN", -0.4, "LOSING"],
  ] as const)("%s at %s kg a week is %s", (phase, kgPerWeek, state) => {
    expect(pace(line(22, kgPerWeek), phase).state).toBe(state);
  });

  const man: PacePreferences = { ...DEFAULT_PACE, sex: "MALE" };
  const woman: PacePreferences = { ...DEFAULT_PACE, sex: "FEMALE" };
  it.each([
    ["man", man, "BULK", 0.4, "IN_RANGE"], ["man", man, "BULK", 0.19, "BELOW"], ["man", man, "BULK", 0.45, "ABOVE"], ["man", man, "CUT", -0.45, "IN_RANGE"],
    ["woman", woman, "BULK", 0.3, "IN_RANGE"], ["woman", woman, "BULK", 0.35, "ABOVE"], ["woman", woman, "CUT", -0.8, "FAST"], ["woman", woman, "MAINTAIN", 0.1, "IN_RANGE"],
  ] as const)("the values of a %s in %s", (_, prefs, phase, kgPerWeek, state) => {
    expect(pace(line(22, kgPerWeek), phase, START, prefs).state).toBe(state);
  });

  it("what the person writes wins over the level, and the level over the sex", () => {
    const advanced: PacePreferences = { ...man, level: "ADVANCED" };
    expect(weeklyRange("BULK", advanced, 80)).toMatchObject({ from: 0.1, to: 0.25 });
    expect(weeklyRange("BULK", { ...advanced, own: { ...DEFAULT_PACE.own, bulk: { from: 0.4, to: 0.8 } } }, 80)).toEqual({ from: 0.5, to: 1, aim: 0.75 });
    expect(weeklyRange("MAINTAIN", { ...man, own: { ...DEFAULT_PACE.own, maintain: 0.4 } }, 80)).toEqual({ from: -0.5, to: 0.5, aim: 0 });
  });

  it("a slower aim widens the cut, a faster one never passes 1 %", () => {
    const cut = (kg: number) => weeklyRange("CUT", { ...DEFAULT_PACE, own: { ...DEFAULT_PACE.own, cut: kg } }, 80);
    expect(cut(0.2)).toEqual({ from: -1, to: -0.25, aim: -0.25 });
    expect(cut(2)).toEqual({ from: -1, to: -0.5, aim: -1 });
  });

  it("going up too fast is only said after 3 weeks in a row (REQ-WEIGH-11)", () => {
    expect(pace(line(21, 0.6), "BULK").state).toBe("WATCHING");
    expect(pace(line(22, 0.6), "BULK").state).toBe("ABOVE");
    // Dos semanas quieto y una de golpe.
    expect(pace(line(36).map((e, i) => ({ ...e, weightKg: 70 + Math.max(0, i - 22) * 0.12 })), "BULK").state).toBe("WATCHING");
  });

  it("10 days of data are never enough", () => {
    expect(pace(line(10, 0.26), "BULK").state).toBe("INSUFFICIENT");
  });

  it("5 weigh-ins are not enough, even across 3 weeks", () => {
    expect(pace(line(22).filter((_, i) => i % 5 === 1), "BULK").state).toBe("INSUFFICIENT");
  });

  it("one weigh-in 2 kg off, any day, does not change the state", () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 21 }), (odd) => {
      const entries = line(22, 0.26).map((e, i) => (i === odd ? { ...e, weightKg: e.weightKg + 2 } : e));
      expect(pace(entries, "BULK").state).toBe("IN_RANGE");
    }));
  });

  it("changing phase starts the window again", () => {
    const entries = line(40, 0.26);
    expect(pace(entries.slice(0, 34), "CUT", day(20)).state).toBe("INSUFFICIENT");
    expect(pace(entries.slice(0, 35), "CUT", day(20)).state).toBe("GAINING");
  });

  it("the projection never has its minimum above its maximum", () => {
    fc.assert(fc.property(
      fc.array(fc.double({ min: 40, max: 200, noNaN: true }), { minLength: 15, maxLength: 40 }),
      fc.constantFrom("BULK", "CUT", "MAINTAIN"), fc.constantFrom("BEGINNER", "INTERMEDIATE", "ADVANCED"),
      (weights, phase, level) => {
        const found = phaseWeightPace(weights.map((weightKg, i) => ({ localDate: day(i), weightKg })), phase, START, { ...DEFAULT_PACE, level }, day(weights.length - 1));
        if (found.state !== "INSUFFICIENT") expect(found.projection.minKg).toBeLessThanOrEqual(found.projection.maxKg);
      },
    ));
  });
});

it("the level comes from the months training (REQ-SETTINGS-3)", () => {
  expect(["2026-12", "2026-07", "2026-06", "2025-01", "2024-12", "2010-01"].map((since) => levelFromTraining(since, "2026-12-23")))
    .toEqual(["BEGINNER", "BEGINNER", "INTERMEDIATE", "INTERMEDIATE", "ADVANCED", "ADVANCED"]);
});

describe("what an exercise asks to write down (REQ-BODYLOAD)", () => {
  it.each([
    ["ADDED", "BODYWEIGHT", 1, "BODY_PLUS_ADDED"],
    ["ADDED", "BODYWEIGHT", null, "ADDED_ONLY"],
    ["ASSISTED", "MACHINE", 1, "ASSISTANCE"],
    ["ADDED", "BARBELL", null, "NORMAL"],
    ["ADDED", "DUMBBELL", null, "NORMAL"],
    ["ADDED", "MACHINE", null, "NORMAL"],
  ] as const)("%s %s with fraction %s is %s", (loadDirection, equipmentType, bodyweightFactor, kind) => expect(loadKind({ loadDirection, equipmentType, bodyweightFactor })).toBe(kind));
});

describe("weeks with pauses (REQ-PROGRESS-6)", () => {
  // Lunes, martes, jueves, viernes y sábado; la semana empieza el lunes 4 de enero de 2027.
  const workoutDays = [1, 2, 4, 5, 6];
  const at = (...days: number[]) => days.map((d) => `2027-01-${String(3 + d).padStart(2, "0")}`);
  const span = (from: number, to: number) => ({ startsOn: at(from)[0]!, endsOn: at(to)[0]! });
  const week = (pauses: PauseSpan[], ...trained: number[]) => computeWeekWithPauses({ workoutDays, sessionDates: at(...trained), pauses, weekStart: "2027-01-04" });

  it.each([
    ["no pause: same as always", [], [1, 2, 4], { done: 3, planned: 5, met: false }, 0, false],
    ["Friday paused and the other 4 done", [span(5, 5)], [1, 2, 4, 6], { done: 4, planned: 4, met: true }, 1, true],
    ["Carnival, Monday to Wednesday: the rest day lowers nothing", [span(1, 3)], [4, 5], { done: 2, planned: 3, met: false }, 2, true],
    ["overlapping pauses take each day once", [span(4, 5), span(5, 6)], [1, 2], { done: 2, planned: 2, met: true }, 3, true],
    ["only a rest day paused", [span(3, 3)], [1, 2, 4, 5], { done: 4, planned: 5, met: false }, 0, true],
    ["everything done in spite of a pause", [span(5, 5)], [1, 2, 4, 5, 6], { done: 5, planned: 5, met: true }, 0, true],
    ["the whole week paused, even if trained", [span(1, 7)], [1], { done: 1, planned: 0, met: false }, 5, true],
  ] as const)("%s", (_, pauses, trained, expected, excused, paused) => {
    expect(week([...pauses], ...trained)).toMatchObject({ week: expected, excused, paused });
  });

  it("works out a pause across two weeks week by week", () => {
    const pauses = [{ startsOn: "2027-01-08", endsOn: "2027-01-12" }];
    const planned = (weekStart: string) => computeWeekWithPauses({ workoutDays, sessionDates: [], pauses, weekStart }).week.planned;
    expect(["2027-01-04", "2027-01-11", "2027-01-18"].map(planned)).toEqual([3, 3, 5]);
  });

  it("a paused week adds when it is met and freezes when it is not", () => {
    const weeks = [{ weekStart: "2026-12-21", met: true, paused: false }, { weekStart: "2026-12-28", met: false, paused: true }, { weekStart: "2027-01-04", met: true, paused: true }];
    expect([computeStreak(weeks, "2027-01-11"), computeLongestStreak(weeks)]).toEqual([2, 2]);
  });

  it("never gives a shorter streak than the old rule, which skipped every paused week", () => {
    const date = fc.integer({ min: 0, max: 69 }).map((n) => addDays("2027-01-04", n));
    const pause = fc.tuple(date, fc.integer({ min: 0, max: 12 })).map(([startsOn, n]) => ({ startsOn, endsOn: addDays(startsOn, n) }));
    fc.assert(fc.property(fc.uniqueArray(fc.integer({ min: 1, max: 7 }), { minLength: 1 }), fc.array(date, { maxLength: 60 }), fc.array(pause, { maxLength: 4 }), (plan, sessionDates, pauses) => {
      const starts = Array.from({ length: 10 }, (_, i) => addDays("2027-01-04", i * 7));
      const weeks = starts.map((weekStart) => {
        const { week: { met }, paused } = computeWeekWithPauses({ workoutDays: plan, sessionDates, pauses, weekStart });
        return { weekStart, met, paused, metBefore: computeWeeklyAdherence(plan.length, sessionDates, weekStart).met };
      });
      const counted = weeks.filter((w) => !w.paused).reverse();
      const broken = counted.findIndex((w) => !w.metBefore);
      expect(computeStreak(weeks, addDays("2027-01-04", 70))).toBeGreaterThanOrEqual(broken === -1 ? counted.length : broken);
    }));
  });
});
