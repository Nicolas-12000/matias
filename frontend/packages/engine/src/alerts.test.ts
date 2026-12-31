// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { alertsFromTarget, evaluateExercise } from "./alerts";
import type { RoutineExerciseConfig, SessionResult, SetEntry } from "./types";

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

const ctx = (over: Partial<{ phase: "CUT" | "MAINTAIN" | "BULK" | null; closing: boolean; isDeload: boolean; fatigue: "TIRED" }> = {}) => ({
  today: TODAY,
  phase: null,
  isDeload: false,
  ...over,
});

const entries = (weight: number, reps: number[]): SetEntry[] =>
  reps.map((r, i) => ({ setNumber: i + 1, weight, reps: r }));

const session = (localDate: string, weight: number, reps: number[]): SessionResult => ({
  localDate,
  sets: entries(weight, reps),
});

const codes = (alerts: { code: string }[]) => alerts.map((a) => a.code);

describe("evaluateExercise", () => {
  it("case 12: a set under the range minimum gives BELOW_RANGE", () => {
    const alerts = evaluateExercise(config(), entries(80, [6]), [], ctx());
    expect(alerts).toEqual([{ code: "BELOW_RANGE", exerciseId: "e1", params: { setNumber: 1, reps: 6, min: 8, max: 12 } }]);
  });

  it("only the latest set speaks of the range, below or above it (REQ-ENG-11)", () => {
    const about = (reps: number[], context = ctx()) => evaluateExercise(config(), entries(80, reps), [], context).filter((a) => a.code.endsWith("_RANGE")).map((a) => [a.code, a.params.setNumber]);
    expect(about([10, 7, 6])).toEqual([["BELOW_RANGE", 3]]);
    expect(about([6, 9])).toEqual([]);
    expect(about([15])).toEqual([["ABOVE_RANGE", 1]]);
    expect(about([10, 9, 13])).toEqual([["ABOVE_RANGE", 3]]);
  });

  it("does not ask for more in a deload, with tiredness or when it is already time to go up", () => {
    const above = (reps: number[], context = ctx()) => codes(evaluateExercise(config(), entries(80, reps), [], context)).includes("ABOVE_RANGE");
    expect(above([15], ctx({ isDeload: true }))).toBe(false);
    expect(above([15], ctx({ fatigue: "TIRED" }))).toBe(false);
    expect(above([12, 12, 14])).toBe(false);
  });

  it("with two sides it waits for both and the weaker one counts", () => {
    const one = config({ laterality: "UNILATERAL" });
    expect(evaluateExercise(one, [{ setNumber: 1, weight: 20, reps: 6, side: "LEFT" }], [], ctx())).toEqual([]);
    expect(codes(evaluateExercise(one, [{ setNumber: 1, weight: 20, reps: 6, side: "LEFT" }, { setNumber: 1, weight: 20, reps: 9, side: "RIGHT" }], [], ctx()))).toContain("BELOW_RANGE");
  });

  it("MISSING_SETS only when the exercise is closing", () => {
    expect(codes(evaluateExercise(config(), entries(80, [10, 10]), [], ctx()))).not.toContain("MISSING_SETS");
    const closing = evaluateExercise(config(), entries(80, [10, 10]), [], ctx({ closing: true }));
    expect(closing).toContainEqual({ code: "MISSING_SETS", exerciseId: "e1", params: { done: 2, planned: 3 } });
  });

  it("READY_TO_INCREASE when every straight set reaches the ceiling", () => {
    expect(codes(evaluateExercise(config(), entries(80, [12, 12, 12]), [], ctx()))).toContain("READY_TO_INCREASE");
    expect(codes(evaluateExercise(config(), entries(80, [12, 12, 11]), [], ctx()))).not.toContain("READY_TO_INCREASE");
  });

  it("READY_TO_INCREASE for top set and backoff: top at max, backoffs at least min (case 9 is no)", () => {
    const c = config({ setScheme: "TOP_SET_BACKOFF", repRange: { min: 6, max: 8 } });
    expect(codes(evaluateExercise(c, entries(100, [8, 6, 6]), [], ctx()))).toContain("READY_TO_INCREASE");
    expect(codes(evaluateExercise(c, entries(100, [8, 5, 5]), [], ctx()))).not.toContain("READY_TO_INCREASE");
  });

  it("case 11: bodyweight without load at the ceiling gives READY_TO_ADD_LOAD, not READY_TO_INCREASE", () => {
    const c = config({ equipmentType: "BODYWEIGHT", repRange: { min: 6, max: 10 } });
    const alerts = codes(evaluateExercise(c, entries(0, [10, 10, 10]), [], ctx()));
    expect(alerts).toContain("READY_TO_ADD_LOAD");
    expect(alerts).not.toContain("READY_TO_INCREASE");
  });

  it("STALL counting the current session, outside a cut", () => {
    const history = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-10", 80, [10, 9, 8])];
    for (const phase of [null, "MAINTAIN", "BULK"] as const) {
      expect(codes(evaluateExercise(config(), entries(80, [10, 9, 8]), history, ctx({ phase })))).toContain("STALL");
    }
  });

  it("case 21: in a cut the same stall is STRENGTH_HELD, never STALL", () => {
    const history = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-10", 80, [10, 9, 8])];
    const alerts = codes(evaluateExercise(config(), entries(80, [10, 9, 8]), history, ctx({ phase: "CUT" })));
    expect(alerts).toContain("STRENGTH_HELD");
    expect(alerts).not.toContain("STALL");
  });

  it("in a cut, performance that fell is neither STRENGTH_HELD nor STALL", () => {
    const history = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-10", 80, [10, 9, 8])];
    const alerts = codes(evaluateExercise(config(), entries(80, [9, 8, 7]), history, ctx({ phase: "CUT" })));
    expect(alerts).not.toContain("STRENGTH_HELD");
    expect(alerts).not.toContain("STALL");
  });

  it("a deload session does not count towards a stall", () => {
    const history = [session("2026-12-14", 80, [10, 9, 8]), session("2026-12-10", 80, [10, 9, 8])];
    expect(codes(evaluateExercise(config(), entries(80, [10, 9, 8]), history, ctx({ isDeload: true })))).not.toContain("STALL");
  });

  it("RETURNING_AFTER_BREAK when the last session was 21 or more days ago", () => {
    const history = [session("2026-11-26", 80, [10, 10, 10])];
    expect(codes(evaluateExercise(config(), entries(70, [10]), history, ctx()))).toContain("RETURNING_AFTER_BREAK");
    const recent = [session("2026-11-27", 80, [10, 10, 10])];
    expect(codes(evaluateExercise(config(), entries(70, [10]), recent, ctx()))).not.toContain("RETURNING_AFTER_BREAK");
  });

  it("gives nothing when nothing was logged yet", () => {
    expect(evaluateExercise(config(), [], [], ctx({ closing: true }))).toEqual([]);
  });

  it("alertsFromTarget turns the suggestions that need a decision into alerts", () => {
    const target = { reason: "FAILED_JUMP" as const, sets: [], offer: { kind: "FAILED_JUMP" as const, sets: [] } };
    expect(alertsFromTarget("e1", target)).toEqual([{ code: "FAILED_JUMP", exerciseId: "e1", params: { reason: "FAILED_JUMP" } }]);
    expect(alertsFromTarget("e1", { reason: "HOLD", sets: [] })).toEqual([]);
  });
});
