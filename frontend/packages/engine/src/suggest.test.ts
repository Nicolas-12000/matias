import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { buildWeightLadder } from "./ladder";
import { detectStall, suggestNextTarget } from "./suggest";
import type { RoutineExerciseConfig, SessionResult, SetEntry, WeightLadder } from "./types";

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

const ctx = (over: Partial<{ today: string; isDeload: boolean }> = {}) => ({
  today: TODAY,
  phase: null,
  isDeload: false,
  ...over,
});

/** Una sesión con el mismo peso en todas las series. */
const session = (localDate: string, weight: number, reps: number[]): SessionResult => ({
  localDate,
  sets: reps.map((r, i) => ({ setNumber: i + 1, weight, reps: r })),
});

const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });

const weights = (t: { sets: { weight: number | null }[] }) => t.sets.map((s) => s.weight);
const goals = (t: { sets: { repGoal: number }[] }) => t.sets.map((s) => s.repGoal);

describe("suggestNextTarget: first time, increase and hold (cases 1 to 5)", () => {
  it("case 1: no history asks for the first weight", () => {
    const t = suggestNextTarget(config(), [], ladder([]), ctx());
    expect(t.reason).toBe("FIRST_TIME");
    expect(weights(t)).toEqual([null, null, null]);
    expect(goals(t)).toEqual([8, 8, 8]);
  });

  it("case 2: all sets at the ceiling move to the next ladder step", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [12, 12, 12])], ladder([75, 80, 85]), ctx());
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([85, 85, 85]);
    expect(goals(t)).toEqual([8, 8, 8]);
  });

  it("case 3: the increment opens a step above the ladder", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [12, 12, 12])], ladder([80], 2.5), ctx());
    expect(weights(t)).toEqual([82.5, 82.5, 82.5]);
  });

  it("case 4: without a next step it holds and the UI asks for the jump", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [12, 12, 12])], ladder([80]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(weights(t)).toEqual([80, 80, 80]);
  });

  it("case 5: fatigue is normal, each set aims one rep above its own last result", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [12, 10, 9])], ladder([80]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(goals(t)).toEqual([12, 11, 10]);
  });

  it("a set missed last time aims at the minimum", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [10, 10])], ladder([80]), ctx());
    expect(goals(t)).toEqual([11, 11, 8]);
  });
});

describe("suggestNextTarget: top set and backoff (cases 7 to 9)", () => {
  const cfg = config({ setScheme: "TOP_SET_BACKOFF", repRange: { min: 6, max: 8 } });

  it("case 7: with only the top set logged, the backoffs come from the percentage", () => {
    const history: SessionResult[] = [{ localDate: "2026-12-15", sets: [{ setNumber: 1, weight: 100, reps: 8 }] }];
    const t = suggestNextTarget(cfg, history, ladder([100]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(weights(t)).toEqual([100, 90, 90]);
  });

  it("case 8: top set at the ceiling and backoffs at the minimum raise the load", () => {
    const history = [backoffSession("2026-12-15", 100, 90, [8, 8, 7])];
    const t = suggestNextTarget(cfg, history, ladder([90, 100, 105]), ctx());
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([105, 90, 90]);
    expect(goals(t)).toEqual([6, 6, 6]);
  });

  it("case 9: a backoff set under the minimum blocks the increase", () => {
    const history = [backoffSession("2026-12-15", 100, 90, [8, 5, 5])];
    const t = suggestNextTarget(cfg, history, ladder([90, 100, 105]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(weights(t)[0]).toBe(100);
  });
});

function backoffSession(localDate: string, top: number, backoff: number, reps: number[]): SessionResult {
  return {
    localDate,
    sets: reps.map((r, i) => ({ setNumber: i + 1, weight: i === 0 ? top : backoff, reps: r })),
  };
}

describe("suggestNextTarget: breaks, deload, bodyweight, assisted, timed (cases 11, 16 to 19)", () => {
  it("case 16: coming back after 20 days drops to 90 % on the ladder", () => {
    const t = suggestNextTarget(config(), [session("2026-11-27", 80, [10, 10, 10])], ladder([70, 75, 80]), ctx());
    expect(t.reason).toBe("RETURN_AFTER_BREAK");
    expect(weights(t)).toEqual([70, 70, 70]);
    expect(goals(t)).toEqual([8, 8, 8]);
  });

  it("case 17: a deload week keeps the weight with half the sets at the minimum", () => {
    const t = suggestNextTarget(config(), [session("2026-12-15", 80, [10, 9, 8])], ladder([80]), ctx({ isDeload: true }));
    expect(t.reason).toBe("DELOAD");
    expect(weights(t)).toEqual([80, 80]);
    expect(goals(t)).toEqual([8, 8]);
  });

  it("case 11: bodyweight at the ceiling asks for added load", () => {
    const cfg = config({ equipmentType: "BODYWEIGHT", repRange: { min: 6, max: 10 } });
    const t = suggestNextTarget(cfg, [session("2026-12-15", 0, [10, 10, 10])], ladder([0]), ctx());
    expect(t.reason).toBe("ADD_LOAD");
    expect(weights(t)).toEqual([0, 0, 0]);
    expect(goals(t)).toEqual([10, 10, 10]);
  });

  it("bodyweight below the ceiling holds by reps", () => {
    const cfg = config({ equipmentType: "BODYWEIGHT", repRange: { min: 6, max: 10 } });
    const t = suggestNextTarget(cfg, [session("2026-12-15", 0, [9, 8, 7])], ladder([0]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(goals(t)).toEqual([10, 9, 8]);
  });

  it("case 18: assisted progress is less assistance", () => {
    const cfg = config({ loadDirection: "ASSISTED", repRange: { min: 6, max: 10 }, equipmentType: "MACHINE" });
    const t = suggestNextTarget(cfg, [session("2026-12-15", 40, [10, 10, 10])], ladder([30, 35, 40]), ctx());
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([35, 35, 35]);
  });

  it("case 19: timed sets add 5 seconds up to the ceiling", () => {
    const cfg = config({ measure: "SECONDS", repRange: { min: 30, max: 60 }, equipmentType: "BODYWEIGHT" });
    const t = suggestNextTarget(cfg, [session("2026-12-15", 0, [40, 35, 30])], ladder([0]), ctx());
    expect(t.reason).toBe("HOLD");
    expect(goals(t)).toEqual([45, 40, 35]);
  });
});

describe("unilateral exercises (case 20)", () => {
  it("the weaker side decides the performance of a set", () => {
    const cfg = config({ laterality: "UNILATERAL" });
    const sets: SetEntry[] = [
      { setNumber: 1, weight: 20, reps: 10, side: "LEFT" },
      { setNumber: 1, weight: 20, reps: 8, side: "RIGHT" },
    ];
    const t = suggestNextTarget(cfg, [{ localDate: "2026-12-15", sets }], ladder([20]), ctx());
    expect(goals(t)[0]).toBe(9);
  });
});

describe("detectStall (case 6)", () => {
  const cfg = config();

  it("case 6: no progress in the last two comparisons is a stall", () => {
    const history = [
      session("2026-12-15", 80, [10, 8, 8]),
      session("2026-12-08", 80, [10, 9, 8]),
      session("2026-12-01", 80, [10, 9, 8]),
    ];
    expect(detectStall(cfg, history)).toBe(true);
    expect(suggestNextTarget(cfg, history, ladder([80]), ctx()).reason).toBe("STALL");
  });

  it("needs three sessions", () => {
    expect(detectStall(cfg, [session("2026-12-15", 80, [10, 9, 8]), session("2026-12-08", 80, [10, 9, 8])])).toBe(false);
  });

  it("one improvement in the window is not a stall", () => {
    const history = [
      session("2026-12-15", 80, [11, 9, 8]),
      session("2026-12-08", 80, [10, 9, 8]),
      session("2026-12-01", 80, [10, 9, 8]),
    ];
    expect(detectStall(cfg, history)).toBe(false);
  });

  it("a heavier weight counts as progress", () => {
    const history = [
      session("2026-12-15", 85, [8, 8, 8]),
      session("2026-12-08", 80, [12, 11, 10]),
      session("2026-12-01", 80, [12, 11, 10]),
    ];
    expect(detectStall(cfg, history)).toBe(false);
  });

  it("deload and return sessions do not count", () => {
    const history = [
      session("2026-12-15", 80, [10, 8, 8]),
      { ...session("2026-12-10", 60, [8, 8]), excluded: true },
      session("2026-12-08", 80, [10, 9, 8]),
      session("2026-12-01", 80, [10, 9, 8]),
    ];
    expect(detectStall(cfg, history)).toBe(true);
  });
});

describe("properties of suggestNextTarget", () => {
  const history = fc
    .record({
      work: fc.integer({ min: 20, max: 200 }),
      sessions: fc.array(fc.array(fc.integer({ min: 0, max: 15 }), { minLength: 1, maxLength: 3 }), {
        minLength: 1,
        maxLength: 4,
      }),
      gap: fc.integer({ min: 0, max: 30 }),
      scheme: fc.constantFrom("STRAIGHT" as const, "TOP_SET_BACKOFF" as const),
      deload: fc.boolean(),
    })
    .map(({ work, sessions, gap, scheme, deload }) => {
      const results = sessions.map((reps, i) =>
        scheme === "TOP_SET_BACKOFF"
          ? backoffSession(`2026-12-${String(15 - i).padStart(2, "0")}`, work, Math.floor(work * 0.9), reps)
          : session(`2026-12-${String(15 - i).padStart(2, "0")}`, work, reps),
      );
      const day = new Date(Date.UTC(2026, 11, 15 + gap)).toISOString().slice(0, 10);
      return { results, scheme, today: day, deload, work };
    });

  it("goals stay in the range, the length matches and weight is never lowered without a reason", () => {
    fc.assert(
      fc.property(history, ({ results, scheme, today, deload, work }) => {
        const cfg = config({ setScheme: scheme, sets: 3 });
        const l = buildWeightLadder(results, 2.5);
        const t = suggestNextTarget(cfg, results, l, ctx({ today, isDeload: deload }));
        expect(t.sets.length).toBe(t.reason === "DELOAD" ? 2 : 3);
        t.sets.forEach((s) => {
          expect(s.repGoal).toBeGreaterThanOrEqual(8);
          expect(s.repGoal).toBeLessThanOrEqual(12);
        });
        const top = t.sets[0]!.weight;
        if (top !== null && t.reason !== "RETURN_AFTER_BREAK") expect(top).toBeGreaterThanOrEqual(work);
        t.sets.slice(1).forEach((s) => {
          if (s.weight !== null && top !== null) expect(s.weight).toBeLessThanOrEqual(top);
        });
      }),
    );
  });
});
