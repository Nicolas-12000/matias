// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { findRecord } from "./records";
import type { RoutineExerciseConfig, SetEntry } from "./types";

const config = (over: Partial<RoutineExerciseConfig> = {}): RoutineExerciseConfig => ({
  exerciseId: "bench", sets: 3, repRange: { min: 8, max: 12 }, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true,
  equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null, ...over,
});
const sets = (...list: Array<[number, number]>): SetEntry[] => list.map(([weight, reps], i) => ({ setNumber: i + 1, weight, reps }));

describe("findRecord", () => {
  it("finds the best set of today when it beats every earlier session", () => {
    const record = findRecord(config(), sets([65, 8], [65, 10], [65, 8]), [sets([60, 12]), sets([60, 10])], null);
    expect(record).toEqual({ setNumber: 2, previous: { session: 0, setNumber: 1 } });
  });

  it("needs something to beat, and beating is more than matching", () => {
    expect(findRecord(config(), sets([100, 12]), [], null)).toBeNull();
    expect(findRecord(config(), sets([60, 12]), [sets([60, 12])], null)).toBeNull();
    expect(findRecord(config(), sets([80, 0]), [sets([20, 5])], null)).toBeNull();
  });

  it("keeps the first of two equal sets", () => {
    expect(findRecord(config(), sets([65, 10], [65, 10]), [sets([60, 10])], null)?.setNumber).toBe(1);
  });

  it("compares seconds in timed exercises", () => {
    const plank = config({ measure: "SECONDS" });
    expect(findRecord(plank, sets([0, 45]), [sets([0, 40])], null)?.setNumber).toBe(1);
    expect(findRecord(plank, sets([0, 40]), [sets([0, 40])], null)).toBeNull();
  });

  it("waits for both sides and takes the weaker one", () => {
    const lunge = config({ laterality: "UNILATERAL" });
    const side = (reps: number, name: "LEFT" | "RIGHT"): SetEntry => ({ setNumber: 1, weight: 20, reps, side: name });
    const before = [[side(10, "LEFT"), side(9, "RIGHT")]];
    expect(findRecord(lunge, [side(12, "LEFT")], before, null)).toBeNull();
    expect(findRecord(lunge, [side(12, "LEFT"), side(9, "RIGHT")], before, null)).toBeNull();
    expect(findRecord(lunge, [side(12, "LEFT"), side(10, "RIGHT")], before, null)?.setNumber).toBe(1);
  });

  it("measures body weight exercises with one body weight, and stays quiet without it", () => {
    const pullUp = config({ equipmentType: "BODYWEIGHT", bodyweightFactor: 1 });
    expect(findRecord(pullUp, sets([5, 8]), [sets([0, 8])], 75)?.setNumber).toBe(1);
    expect(findRecord(pullUp, sets([0, 8]), [sets([0, 8])], 90)).toBeNull();
    expect(findRecord(pullUp, sets([5, 8]), [sets([0, 8])], null)).toBeNull();
  });

  it("reads less assistance as more load, and never more assistance", () => {
    const assisted = config({ loadDirection: "ASSISTED", bodyweightFactor: 1 });
    expect(findRecord(assisted, sets([30, 8]), [sets([40, 8])], 75)?.setNumber).toBe(1);
    expect(findRecord(assisted, sets([50, 8]), [sets([40, 8])], 75)).toBeNull();
    expect(findRecord(config({ loadDirection: "ASSISTED" }), sets([50, 8]), [sets([40, 8])], 75)).toBeNull();
  });
});
