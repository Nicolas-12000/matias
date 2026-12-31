// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { calibrateNextSet } from "./calibration";
import { suggestNextTarget } from "./suggest";
import type { EquipmentProfile, RoutineExerciseConfig, SessionResult, TargetContext, WeightLadder } from "./types";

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
const ctx = (over: Partial<TargetContext> = {}): TargetContext => ({ today: "2026-12-20", phase: null, isDeload: false, ...over });
const barbell: EquipmentProfile = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
const flat = (localDate: string, weight: number, reps: number[]): SessionResult => ({
  localDate,
  sets: reps.map((r, i) => ({ setNumber: i + 1, weight, reps: r })),
});
const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });
// Pesos que se pueden armar con barra de 20 y discos típicos: 20, 25, 30...
const AVAILABLE = Array.from({ length: 20 }, (_, i) => 20 + 5 * i);

describe("calibration between sets of the first session (P22, P23)", () => {
  it("P22: 40 x 15 gives 1RM 60 and suggests 45 for the next set", () => {
    expect(calibrateNextSet(config(), [{ setNumber: 1, weight: 40, reps: 15 }], AVAILABLE)).toBe(45);
  });

  it("P23: 40 x 5 gives 1RM ≈ 46.7 and suggests 35", () => {
    expect(calibrateNextSet(config(), [{ setNumber: 1, weight: 40, reps: 5 }], AVAILABLE)).toBe(35);
  });

  it("keeps the weight when the set landed inside the range", () => {
    expect(calibrateNextSet(config(), [{ setNumber: 1, weight: 40, reps: 10 }], AVAILABLE)).toBe(40);
  });

  it("never goes below the lightest available weight", () => {
    expect(calibrateNextSet(config(), [{ setNumber: 1, weight: 20, reps: 1 }], AVAILABLE)).toBe(20);
  });
});

describe("sessions 2 and 3 can jump more than one step (P24, P25)", () => {
  it("P24: 40 x [20, 18, 16] jumps two steps, to 50", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 40, [20, 18, 16])], ladder([40]), barbell, ctx());
    expect(t.sets.map((s) => s.weight)).toEqual([50, 50, 50]);
  });

  it("P25: 40 x [16, 15, 14] jumps one step, to 45", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 40, [16, 15, 14])], ladder([40]), barbell, ctx());
    expect(t.sets.map((s) => s.weight)).toEqual([45, 45, 45]);
  });

  it("from session 4 on, it goes up one step only", () => {
    const history = [
      flat("2026-12-18", 40, [20, 18, 16]),
      flat("2026-12-15", 40, [12, 12, 12]),
      flat("2026-12-12", 40, [12, 12, 12]),
    ];
    const t = suggestNextTarget(config(), history, ladder([40]), barbell, ctx());
    expect(t.sets[0]!.weight).toBe(45);
  });
});

describe("a context without history (P11, P14, P38, P39)", () => {
  it("P11: range edited, last 1RM 84: NEW_CONTEXT at 70", () => {
    const edited = config({ repRange: { min: 6, max: 10 } });
    const t = suggestNextTarget(edited, [], ladder([]), barbell, ctx({ fallbackHistory: [flat("2026-12-10", 60, [12, 12, 12])] }));
    expect(t.reason).toBe("NEW_CONTEXT");
    expect(t.sets.map((s) => s.weight)).toEqual([70, 70, 70]);
    expect(t.sets.map((s) => s.repGoal)).toEqual([6, 6, 6]);
  });

  it("P14: machine in a new gym, nothing known: FIRST_TIME", () => {
    const t = suggestNextTarget(config({ equipmentType: "MACHINE" }), [], ladder([]), null, ctx());
    expect(t.reason).toBe("FIRST_TIME");
    expect(t.sets.every((s) => s.weight === null)).toBe(true);
  });

  it("P38: machine with 100 elsewhere, same unit: NEW_GYM_REFERENCE at 85", () => {
    const t = suggestNextTarget(
      config({ equipmentType: "MACHINE" }),
      [],
      ladder([]),
      { equipment: "MACHINE", unit: "KG" },
      ctx({ gymReference: { lastWorkWeight: 100, unit: "KG", gymName: "Mi gimnasio" } }),
    );
    expect(t.reason).toBe("NEW_GYM_REFERENCE");
    expect(t.sets.map((s) => s.weight)).toEqual([85, 85, 85]);
  });

  it("P39: machine in machine units: FIRST_TIME with no number", () => {
    const t = suggestNextTarget(
      config({ equipmentType: "MACHINE" }),
      [],
      ladder([]),
      { equipment: "MACHINE", unit: "MACHINE_UNITS" },
      ctx({ gymReference: { lastWorkWeight: 100, unit: "MACHINE_UNITS", gymName: "Mi gimnasio" } }),
    );
    expect(t.reason).toBe("FIRST_TIME");
    expect(t.sets.every((s) => s.weight === null)).toBe(true);
  });
});

describe("machines, where the weights are learned (REQ-GYM-7, REQ-GYM-15)", () => {
  const machine = { equipment: "MACHINE", unit: "KG" } as const;
  const onMachine = (over = {}) => config({ equipmentType: "MACHINE", ...over });

  it("sessions 2 and 3 can jump more than one step too", () => {
    const t = suggestNextTarget(onMachine(), [flat("2026-12-18", 40, [20, 18, 16])], ladder([40], 5), machine, ctx());
    expect(t.sets.map((s) => s.weight)).toEqual([50, 50, 50]);
  });

  it("another rep range moves the weight instead of repeating it", () => {
    const heavier = onMachine({ repRange: { min: 6, max: 10 } });
    const t = suggestNextTarget(heavier, [], ladder([]), machine, ctx({ fallbackHistory: [flat("2026-12-10", 60, [12, 12, 12])] }));
    expect([t.reason, t.sets[0]!.weight]).toEqual(["NEW_CONTEXT", 70]);
  });

  it("coming back from a break goes down about 10 %, not to the last weight known", () => {
    const t = suggestNextTarget(onMachine(), [flat("2026-11-20", 40, [10, 10, 10]), flat("2026-11-17", 20, [12, 12, 12])], ladder([20, 40]), machine, ctx());
    expect([t.reason, t.sets[0]!.weight]).toEqual(["RETURN_AFTER_BREAK", 35]);
  });

  it("on a bar it goes down to a weight the plates can build", () => {
    const t = suggestNextTarget(config(), [flat("2026-11-20", 60, [10, 10, 10])], ladder([60], 2.5), barbell, ctx());
    expect([t.reason, t.sets[0]!.weight]).toEqual(["RETURN_AFTER_BREAK", 50]);
  });
});

describe("exercises that also move the body (REQ-GYM-16)", () => {
  const pullUp = (over = {}) => config({ equipmentType: "BODYWEIGHT", bodyweightFactor: 1, ...over });
  const done = [flat("2026-12-18", 10, [12, 12, 12]), flat("2026-12-15", 10, [11, 11, 11]), flat("2026-12-12", 10, [10, 10, 10])];

  it("a small jump over the whole load goes up in every set", () => {
    const t = suggestNextTarget(pullUp(), done, ladder([10], 5), null, ctx({ bodyWeight: 75 }));
    expect([t.reason, t.sets.map((s) => s.weight)]).toEqual(["INCREASE", [15, 15, 15]]);
  });

  it("without a known body weight it goes up one set at a time, as before", () => {
    expect(suggestNextTarget(pullUp(), done, ladder([10], 5), null, ctx()).reason).toBe("STAGED_INCREASE");
  });

  it("someone who has never added weight is not told to because the range changed", () => {
    const t = suggestNextTarget(pullUp({ repRange: { min: 5, max: 8 } }), [], ladder([]), null, ctx({ bodyWeight: 75, fallbackHistory: [flat("2026-12-10", 0, [12, 12, 12])] }));
    expect(t.sets.map((s) => s.weight)).toEqual([0, 0, 0]);
  });
});

it("going down because of a break is not a reset that was tried", () => {
  // Tres veces a 60 sin moverse, con dos pausas antes: es el primer estancamiento, no el tercero.
  const stuck = ["2026-12-18", "2026-12-12", "2026-12-06", "2026-12-01"].map((date) => flat(date, 60, [9, 9, 9]));
  const pauses = [flat("2026-11-10", 55, [10, 10, 10]), flat("2026-10-20", 60, [9, 9, 9]), flat("2026-10-01", 55, [10, 10, 10]), flat("2026-09-10", 60, [9, 9, 9])];
  const t = suggestNextTarget(config(), [...stuck, ...pauses], ladder([55, 60]), barbell, ctx());
  expect(t.offer?.kind).toBe("RESET");
});
