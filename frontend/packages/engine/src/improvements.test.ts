// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { detectStall, suggestNextTarget } from "./suggest";
import { adaptedOn, isLongRoutine, routineStart } from "./routine-age";
import { addDays } from "./session";
import { ageBandOf, ageOn, PARAMS_BY_AGE_BAND, paramsFor } from "./thresholds";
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

describe("REQ-ENG-4 worsening", () => {
  const history = [session("2026-12-14", 80, [9, 8, 8]), session("2026-12-10", 80, [10, 9, 9]), session("2026-12-06", 80, [10, 10, 10])];

  it("two drops in a row at the same weight: keeps the load and offers a reset", () => {
    const t = suggestNextTarget(config(), history, ladder([70, 75, 80]), null, ctx());
    expect(t.reason).toBe("RESET");
    expect(weights(t)).toEqual([80, 80, 80]);
    expect(t.offer).toEqual({
      kind: "RESET",
      because: "WORSENING",
      sets: [
        { weight: 70, repGoal: 8 },
        { weight: 70, repGoal: 8 },
        { weight: 70, repGoal: 8 },
      ],
    });
  });

  it("one drop is not worsening", () => {
    const h = [session("2026-12-14", 80, [9, 8, 8]), session("2026-12-10", 80, [10, 9, 9]), session("2026-12-06", 80, [10, 9, 9])];
    expect(suggestNextTarget(config(), h, ladder([70, 75, 80]), null, ctx()).offer).toBeUndefined();
  });
});

describe("REQ-ENG-5 staged stall handling", () => {
  const stalled = (dates: string[]) => dates.map((d) => session(d, 80, [10, 9, 8]));

  it("first stall: hold", () => {
    const t = suggestNextTarget(config(), stalled(["2026-12-14", "2026-12-10", "2026-12-06"]), ladder([70, 75, 80]), null, ctx());
    expect(t.reason).toBe("STALL");
    expect(t.offer).toBeUndefined();
  });

  it("second consecutive stall: keeps the load and offers a reset of one step", () => {
    const t = suggestNextTarget(config(), stalled(["2026-12-15", "2026-12-12", "2026-12-09", "2026-12-06"]), ladder([70, 75, 80]), null, ctx());
    expect(t.reason).toBe("RESET");
    expect(weights(t)).toEqual([80, 80, 80]);
    expect(t.offer).toMatchObject({ kind: "RESET", because: "STALL" });
  });

  const at = (start: string, weight: number, reps: number[][]) => reps.map((r, i) => session(addDays(start, i * 3), weight, r));
  const flat = [[10, 9, 8], [10, 9, 8], [10, 9, 8], [10, 9, 8]];

  it("after a confirmed reset the stall is measured from the new starting point", () => {
    const h = [...at("2026-11-20", 80, flat), ...at("2026-12-02", 70, [[12, 12, 12]]), ...at("2026-12-05", 75, [[9, 8, 8]])].reverse();
    const t = suggestNextTarget(config(), h, ladder([70, 75, 80]), null, ctx({ today: "2026-12-08" }));
    expect(t.reason).toBe("HOLD");
    expect(t.offer).toBeUndefined();
  });

  it("a stall after two resets from that weight offers another range or a variation", () => {
    const once = [...at("2026-11-01", 80, flat), ...at("2026-11-13", 70, [[12, 12, 12]])];
    const twice = [...once, ...at("2026-11-16", 80, flat), ...at("2026-11-28", 70, [[12, 12, 12]]), ...at("2026-12-01", 80, [...flat, ...flat, ...flat])];
    const t = suggestNextTarget(config(), twice.reverse(), ladder([70, 80]), null, ctx({ today: "2027-01-06" }));
    expect(t).toMatchObject({ reason: "STALL", offer: { kind: "CHANGE_STIMULUS" } });
  });

  it("more reps in the later sets is progress, even with the first set at the ceiling", () => {
    const h = [session("2026-12-14", 80, [12, 12, 11]), session("2026-12-07", 80, [12, 11, 10]), session("2026-11-30", 80, [12, 10, 9])];
    expect(detectStall(config(), h)).toBe(false);
  });

  it("a finished staged increase is neither worsening nor a stall", () => {
    const mixed = (date: string, sets: Array<[number, number]>): SessionResult => ({ localDate: date, sets: sets.map(([weight, reps], i) => ({ setNumber: i + 1, weight, reps })) });
    const h = [mixed("2026-12-15", [[12, 10], [12, 9], [12, 8]]), mixed("2026-12-11", [[12, 9], [12, 8], [10, 12]]), mixed("2026-12-07", [[12, 8], [10, 12], [10, 12]])];
    const t = suggestNextTarget(config({ equipmentType: "DUMBBELL" }), h, ladder([10, 12, 14]), { equipment: "DUMBBELL", unit: "KG", rack: [10, 12, 14] }, ctx());
    expect(t).toMatchObject({ reason: "HOLD", sets: [{ weight: 12, repGoal: 11 }, { weight: 12, repGoal: 10 }, { weight: 12, repGoal: 9 }] });
    expect(t.offer).toBeUndefined();
  });

  it("at the ceiling with no known next weight it holds, so the screen can ask for the jump", () => {
    const h = at("2026-12-04", 40, [[12, 12, 12], [12, 12, 12], [12, 12, 12], [12, 12, 12]]).reverse();
    expect(suggestNextTarget(config({ equipmentType: "MACHINE" }), h, ladder([40]), null, ctx())).toMatchObject({ reason: "HOLD" });
  });
});

describe("the session after coming back from a break", () => {
  const back = (days: number, reps: number[]) => {
    const returned = "2026-12-14";
    return suggestNextTarget(config(), [{ ...session(returned, 70, reps), excluded: true }, session(addDays(returned, -days), 80, [10, 9, 8])], ladder([70, 75, 80]), null, ctx());
  };
  it("a short break: the earlier weight comes back if that day stayed in the range", () => {
    expect(weights(back(22, [9, 8, 8]))).toEqual([80, 80, 80]);
    expect(weights(back(22, [9, 8, 7]))).toEqual([70, 70, 70]);
  });
  it("a long break: only if that day's mark is enough for it", () => {
    expect(weights(back(90, [10, 9, 8]))).toEqual([70, 70, 70]);
    expect(weights(back(90, [15, 14, 13]))).toEqual([80, 80, 80]);
  });
});

describe("REQ-ROUTINE-11 to 13 age of the routine", () => {
  it("starts at the earliest of the typed month, counted from its last day, and the first workout", () => {
    expect(routineStart(null, null, TODAY)).toBe(TODAY);
    expect(routineStart("2026-12", null, TODAY)).toBe(TODAY);
    expect(routineStart("2026-12", "2026-12-03", TODAY)).toBe("2026-12-03");
    expect(routineStart("2026-02", "2026-12-03", TODAY)).toBe("2026-02-28");
    expect(routineStart("2026-11", "2026-08-01", TODAY)).toBe("2026-08-01");
    expect(adaptedOn("2026-12-01")).toBe("2026-12-22");
    expect([isLongRoutine("2026-09-25", TODAY), isLongRoutine("2026-09-24", TODAY)]).toEqual([false, true]);
  });

  const flat = ["2026-12-15", "2026-12-12", "2026-12-09", "2026-12-06"].map((d) => session(d, 80, [10, 9, 8]));

  it("sessions of the first weeks never make a stall", () => {
    const adapting = flat.map((s, i) => ({ ...s, adapting: i > 1 }));
    expect([detectStall(config(), flat), detectStall(config(), adapting)]).toEqual([true, false]);
    expect(suggestNextTarget(config(), adapting, ladder([70, 75, 80]), null, ctx()).reason).toBe("HOLD");
  });

  it("in a long routine the second stall offers a variation; the first one still holds", () => {
    const long = ctx({ longRoutine: true });
    expect(suggestNextTarget(config(), flat, ladder([70, 75, 80]), null, long)).toMatchObject({ reason: "STALL", offer: { kind: "CHANGE_STIMULUS" } });
    expect(suggestNextTarget(config(), flat.slice(0, 3), ladder([70, 75, 80]), null, long).offer).toBeUndefined();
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
    const t = suggestNextTarget(config(), h, ladder([75, 80, 85]), null, ctx({ fatigue: "TIRED" }));
    expect(t.reason).toBe("HOLD");
    expect(weights(t)).toEqual([80, 80, 80]);
  });

  it("good and normal change nothing", () => {
    const h = [session("2026-12-15", 80, [12, 12, 12])];
    for (const fatigue of ["GOOD", "NORMAL"]) {
      expect(suggestNextTarget(config(), h, ladder([75, 80, 85]), null, ctx({ fatigue })).reason).toBe("INCREASE");
    }
  });
});

describe("REQ-AGE: with the years, more patience and a lighter comeback", () => {
  const flat = ["2026-12-14", "2026-12-10", "2026-12-06"].map((d) => session(d, 80, [10, 9, 8]));

  it("the band comes from the date of birth, and without it nothing changes", () => {
    expect(["2008-12-31", "2008-01-01", "1986-12-31", "1986-01-01", "1966-12-31", "1966-01-01", "1956-01-01"].map((date) => ageBandOf(date, TODAY))).toEqual(["UNDER_18", "UNDER_40", "UNDER_40", "FROM_40", "FROM_40", "FROM_60", "FROM_70"]);
    expect(ageBandOf(null, TODAY)).toBeUndefined();
    expect(paramsFor(undefined)).toEqual(PARAMS_BY_AGE_BAND.UNDER_40);
  });

  it("someone advanced waits as long as from 40 on before a stall, and comes back from a break the same", () => {
    expect(["2000-01-01", null, "1980-01-01", "1950-01-01", "2010-01-01"].map((date) => ageBandOf(date, TODAY, true))).toEqual(["UNDER_40_ADVANCED", "UNDER_40_ADVANCED", "FROM_40", "FROM_70", "UNDER_18"]);
    expect(detectStall(config(), flat, "UNDER_40_ADVANCED")).toBe(false);
    expect(detectStall(config(), [...flat, session("2026-11-25", 80, [10, 9, 8])], "UNDER_40_ADVANCED")).toBe(true);
    expect(paramsFor("UNDER_40_ADVANCED").returnLoadFactor).toBe(PARAMS_BY_AGE_BAND.UNDER_40.returnLoadFactor);
  });

  it("the age changes on the birthday, not before", () => {
    expect(["2026-03-13", "2026-03-14", "2026-03-15"].map((today) => ageOn("1998-03-14", today))).toEqual([27, 28, 28]);
    expect(["2027-02-28", "2027-03-01"].map((today) => ageOn("2000-02-29", today))).toEqual([26, 27]);
  });

  it("the same three flat sessions are a stall at 25 and too early to tell at 45 and 65", () => {
    expect(detectStall(config(), flat, "UNDER_40")).toBe(true);
    expect(detectStall(config(), flat, "FROM_40")).toBe(false);
    expect(detectStall(config(), flat, "FROM_60")).toBe(false);
  });

  it("comes back lighter from a break", () => {
    const h = [session("2026-11-25", 100, [10, 9, 8])];
    const top = (ageBand: string) => weights(suggestNextTarget(config(), h, ladder([], 5), null, ctx({ ageBand })))[0];
    expect(["UNDER_18", "UNDER_40", "FROM_40", "FROM_60", "FROM_70"].map(top)).toEqual([90, 90, 85, 80, 75]);
  });

  it("with the same session, at 21 every set goes up; at 80 and at 16 only the first one does", () => {
    const h = [session("2026-12-14", 100, [12, 12, 12])];
    const next = (ageBand?: string) => suggestNextTarget(config(), h, ladder([100, 105]), null, ctx({ ageBand }));
    expect([weights(next("UNDER_40")), next("UNDER_40").reason]).toEqual([[105, 105, 105], "INCREASE"]);
    expect([weights(next("FROM_70")), next("FROM_70").reason]).toEqual([[105, 100, 100], "STAGED_INCREASE"]);
    expect(weights(next("UNDER_18"))).toEqual([105, 100, 100]);
  });
});

describe("tired sessions weigh less, they never invalidate", () => {
  const tired = (s: SessionResult): SessionResult => ({ ...s, tired: true });
  const older = [session("2026-12-10", 80, [10, 9, 9]), session("2026-12-06", 80, [10, 10, 10])];

  it("a tired session that went worse is not evidence of worsening", () => {
    const history = [tired(session("2026-12-14", 80, [9, 8, 8])), ...older];
    expect(suggestNextTarget(config(), history, ladder([70, 75, 80]), null, ctx()).reason).toBe("HOLD");
  });

  it("the same session without the tired mark does count", () => {
    const history = [session("2026-12-14", 80, [9, 8, 8]), ...older];
    expect(suggestNextTarget(config(), history, ladder([70, 75, 80]), null, ctx()).reason).toBe("RESET");
  });

  it("the target still follows what really happened in the tired session", () => {
    const history = [tired(session("2026-12-14", 80, [9, 8, 8])), ...older];
    expect(suggestNextTarget(config(), history, ladder([70, 75, 80]), null, ctx()).sets.map((s) => s.repGoal)).toEqual([10, 9, 9]);
  });

  it("a tired session that improved counts in full", () => {
    const flat = [session("2026-12-10", 80, [10, 9, 8]), session("2026-12-06", 80, [10, 9, 8]), session("2026-11-26", 80, [10, 9, 8])];
    const history = [tired(session("2026-12-14", 80, [12, 11, 10])), ...flat];
    expect(detectStall(config(), history)).toBe(false);
  });

  it("a tired setback does not make a stall", () => {
    const flat = [session("2026-12-10", 80, [10, 9, 8]), session("2026-12-02", 80, [10, 9, 8])];
    expect(detectStall(config(), [session("2026-12-14", 80, [10, 9, 8]), ...flat])).toBe(true);
    expect(detectStall(config(), [tired(session("2026-12-14", 80, [10, 9, 8])), ...flat])).toBe(false);
  });
});
