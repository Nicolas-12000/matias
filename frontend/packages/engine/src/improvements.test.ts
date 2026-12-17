// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { detectStall, suggestNextTarget } from "./suggest";
import { PARAMS_BY_AGE_BAND, paramsFor } from "./thresholds";
import type { RoutineExerciseConfig, SessionResult, WeightLadder } from "./types";

const TODAY = "2026-12-17";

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

const ctx = (over: Record<string, unknown> = {}) => ({ today: TODAY, phase: null, isDeload: false, ...over });
const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });
const session = (localDate: string, weight: number, reps: number[]): SessionResult => ({
  localDate,
  sets: reps.map((r, i) => ({ setNumber: i + 1, weight, reps: r })),
});
const weights = (t: { sets: { weight: number | null }[] }) => t.sets.map((s) => s.weight);
const goals = (t: { sets: { repGoal: number }[] }) => t.sets.map((s) => s.repGoal);

describe("REQ-ENG-2 rollback after a failed jump", () => {
  const history = [
    session("2026-12-15", 85, [7, 6, 5]),
    session("2026-12-11", 85, [7, 7, 6]),
    session("2026-12-08", 80, [12, 12, 12]),
  ];

  it("suggests the previous ladder step when half or more of the sets fall under the minimum twice in a row", () => {
    const t = suggestNextTarget(config(), history, ladder([75, 80, 85]), ctx());
    expect(t.reason).toBe("ROLLBACK");
    expect(weights(t)).toEqual([80, 80, 80]);
    expect(goals(t)).toEqual([8, 8, 8]);
  });

  it("does nothing after a single bad session", () => {
    const one = [session("2026-12-15", 85, [7, 6, 5]), session("2026-12-11", 85, [10, 9, 8]), session("2026-12-08", 80, [12, 12, 12])];
    expect(suggestNextTarget(config(), one, ladder([75, 80, 85]), ctx()).reason).not.toBe("ROLLBACK");
  });

  it("never goes below the lowest step", () => {
    expect(suggestNextTarget(config(), history, ladder([85]), ctx()).reason).not.toBe("ROLLBACK");
  });

  it("in assisted exercises a rollback means more assistance", () => {
    const assisted = config({ loadDirection: "ASSISTED", repRange: { min: 6, max: 10 } });
    const h = [session("2026-12-15", 35, [5, 4, 3]), session("2026-12-11", 35, [5, 5, 4]), session("2026-12-08", 40, [10, 10, 10])];
    const t = suggestNextTarget(assisted, h, ladder([30, 35, 40]), ctx());
    expect(t.reason).toBe("ROLLBACK");
    expect(weights(t)).toEqual([40, 40, 40]);
  });
});

describe("REQ-ENG-3 big jumps", () => {
  it("asks for reps past the ceiling when the next step would not reach the minimum", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 100, [12, 12, 12])], ladder([100, 120]), ctx());
    expect(t.reason).toBe("EXTEND_RANGE");
    expect(weights(t)).toEqual([100, 100, 100]);
    expect(goals(t)).toEqual([14, 14, 14]);
  });

  it("offers raising only the top set in top set and backoff", () => {
    const c = config({ setScheme: "TOP_SET_BACKOFF", repRange: { min: 6, max: 8 } });
    const last: SessionResult = {
      localDate: "2026-12-15",
      sets: [
        { setNumber: 1, weight: 100, reps: 8 },
        { setNumber: 2, weight: 90, reps: 6 },
        { setNumber: 3, weight: 90, reps: 6 },
      ],
    };
    const t = suggestNextTarget(c, [last], ladder([90, 100, 125]), ctx());
    expect(t.reason).toBe("EXTEND_RANGE");
    expect(t.offer).toEqual({
      kind: "RAISE_TOP_SET_ONLY",
      sets: [
        { weight: 125, repGoal: 6 },
        { weight: 90, repGoal: 6 },
        { weight: 90, repGoal: 6 },
      ],
    });
  });

  it("a normal jump is still INCREASE", () => {
    expect(suggestNextTarget(config(), [session("2026-12-15", 80, [12, 12, 12])], ladder([75, 80, 85]), ctx()).reason).toBe("INCREASE");
  });
});

describe("REQ-ENG-4 worsening", () => {
  const history = [session("2026-12-14", 80, [9, 8, 8]), session("2026-12-10", 80, [10, 9, 9]), session("2026-12-06", 80, [10, 10, 10])];

  it("two drops in a row at the same weight: keeps the load and offers a reset", () => {
    const t = suggestNextTarget(config(), history, ladder([70, 75, 80]), ctx());
    expect(t.reason).toBe("WORSENING");
    expect(weights(t)).toEqual([80, 80, 80]);
    expect(t.offer).toEqual({
      kind: "RESET",
      sets: [
        { weight: 70, repGoal: 8 },
        { weight: 70, repGoal: 8 },
        { weight: 70, repGoal: 8 },
      ],
    });
  });

  it("one drop is not worsening", () => {
    const h = [session("2026-12-14", 80, [9, 8, 8]), session("2026-12-10", 80, [10, 9, 9]), session("2026-12-06", 80, [10, 9, 9])];
    expect(suggestNextTarget(config(), h, ladder([70, 75, 80]), ctx()).reason).not.toBe("WORSENING");
  });
});

describe("REQ-ENG-5 staged stall handling", () => {
  const stalled = (dates: string[]) => dates.map((d) => session(d, 80, [10, 9, 8]));

  it("first stall: hold", () => {
    const t = suggestNextTarget(config(), stalled(["2026-12-14", "2026-12-10", "2026-12-06"]), ladder([70, 75, 80]), ctx());
    expect(t.reason).toBe("STALL");
    expect(t.offer).toBeUndefined();
  });

  it("second consecutive stall: keeps the load and offers a reset of one step", () => {
    const t = suggestNextTarget(config(), stalled(["2026-12-15", "2026-12-12", "2026-12-09", "2026-12-06"]), ladder([70, 75, 80]), ctx());
    expect(t.reason).toBe("STALL_RESET_SUGGESTED");
    expect(weights(t)).toEqual([80, 80, 80]);
    expect(t.offer?.kind).toBe("RESET");
  });

  it("two stalls past a reset: offers another range or a variation", () => {
    const after = ["2026-12-16", "2026-12-13", "2026-12-10", "2026-12-07", "2026-12-04"].map((d) => session(d, 70, [10, 9, 8]));
    const t = suggestNextTarget(config(), [...after, session("2026-12-01", 80, [10, 9, 8])], ladder([70, 75, 80]), ctx());
    expect(t.reason).toBe("STALL_RESET_SUGGESTED");
    expect(t.offer).toEqual({ kind: "CHANGE_STIMULUS" });
  });
});

describe("REQ-ENG-8 stall by time", () => {
  it("three sessions in 21 days with no better 1RM is a stall", () => {
    const h = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-07", 80, [10, 9, 8]), session("2026-11-30", 80, [10, 9, 8])];
    expect(detectStall(config(), h)).toBe(true);
  });

  it("a better 1RM inside the window is not a stall", () => {
    const h = [session("2026-12-14", 85, [8, 8, 8]), session("2026-12-07", 80, [10, 9, 8]), session("2026-11-30", 80, [10, 9, 8])];
    expect(detectStall(config(), h)).toBe(false);
  });

  it("sessions too far apart never make a stall", () => {
    const h = [session("2026-12-14", 80, [10, 9, 8]), session("2026-11-20", 80, [10, 9, 8]), session("2026-10-20", 80, [10, 9, 8])];
    expect(detectStall(config(), h)).toBe(false);
  });

  it("body weight exercises compare reps, not an estimated 1RM of zero", () => {
    const bw = config({ equipmentType: "BODYWEIGHT" });
    const improving = [session("2026-12-14", 0, [10, 9, 8]), session("2026-12-07", 0, [9, 8, 7]), session("2026-11-30", 0, [8, 7, 6])];
    expect(detectStall(bw, improving)).toBe(false);
  });
});

describe("REQ-ENG-9 one-tap check", () => {
  it("tired means no increase that day", () => {
    const h = [session("2026-12-15", 80, [12, 12, 12])];
    const t = suggestNextTarget(config(), h, ladder([75, 80, 85]), ctx({ fatigue: "TIRED" }));
    expect(t.reason).toBe("HOLD");
    expect(weights(t)).toEqual([80, 80, 80]);
  });

  it("good and normal change nothing", () => {
    const h = [session("2026-12-15", 80, [12, 12, 12])];
    for (const fatigue of ["GOOD", "NORMAL"]) {
      expect(suggestNextTarget(config(), h, ladder([75, 80, 85]), ctx({ fatigue })).reason).toBe("INCREASE");
    }
  });
});

describe("REQ-AGE table starts equal to the base", () => {
  it("every band has the same parameters", () => {
    const base = PARAMS_BY_AGE_BAND.UNDER_40;
    expect(PARAMS_BY_AGE_BAND.FROM_40).toEqual(base);
    expect(PARAMS_BY_AGE_BAND.FROM_60).toEqual(base);
    expect(paramsFor(undefined)).toEqual(base);
  });

  it("the suggestion does not depend on the band yet", () => {
    const h = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-10", 80, [10, 9, 8]), session("2026-12-06", 80, [10, 9, 8])];
    const base = suggestNextTarget(config(), h, ladder([75, 80, 85]), ctx());
    for (const ageBand of ["UNDER_40", "FROM_40", "FROM_60"]) {
      expect(suggestNextTarget(config(), h, ladder([75, 80, 85]), ctx({ ageBand }))).toEqual(base);
    }
  });
});
