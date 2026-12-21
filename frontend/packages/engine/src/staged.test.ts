// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { alertsFromTarget } from "./alerts";
import { suggestNextTarget } from "./suggest";
import type { EquipmentProfile, RoutineExerciseConfig, SessionResult, WeightLadder } from "./types";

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
const ctx = { today: "2026-12-20", phase: null, isDeload: false };
const barbell = (plates: number[]): EquipmentProfile => ({ equipment: "BARBELL", unit: "KG", barWeight: 20, plates });
const TYPICAL = [2.5, 5, 10, 15, 20];
const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });
const mixed = (localDate: string, sets: Array<[number, number]>): SessionResult => ({
  localDate,
  sets: sets.map(([weight, reps], i) => ({ setNumber: i + 1, weight, reps })),
});
const flat = (localDate: string, weight: number, reps: number[]) => mixed(localDate, reps.map((r) => [weight, r]));
const weights = (t: { sets: { weight: number | null }[] }) => t.sets.map((s) => s.weight);
const goals = (t: { sets: { repGoal: number }[] }) => t.sets.map((s) => s.repGoal);

describe("viable jumps: INCREASE or STAGED_INCREASE (P1 to P4, P8)", () => {
  it("P1: bench, 60 x 12, the jump to 65 still gives 8 reps", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 60, [12, 12, 12])], ladder([60]), barbell(TYPICAL), ctx);
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([65, 65, 65]);
    expect(goals(t)).toEqual([8, 8, 8]);
  });

  it("P2: squat, 40 x 12, the jump to 45 gives only 7 reps: stage it", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 40, [12, 12, 12])], ladder([40]), barbell(TYPICAL), ctx);
    expect(t.reason).toBe("STAGED_INCREASE");
    expect(weights(t)).toEqual([45, 40, 40]);
    expect(goals(t)).toEqual([8, 12, 12]);
  });

  it("P3: with a 1.25 plate the jump is 42.5 and gives 9 reps: normal increase", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 40, [12, 12, 12])], ladder([40]), barbell([1.25, ...TYPICAL]), ctx);
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([42.5, 42.5, 42.5]);
  });

  it("P4: dumbbells, rack 8-10-12-14, 10 x 12: 12 would give 5 reps, stage it", () => {
    const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14] };
    const t = suggestNextTarget(config({ equipmentType: "DUMBBELL" }), [flat("2026-12-18", 10, [12, 12, 12])], ladder([10]), rack, ctx);
    expect(t.reason).toBe("STAGED_INCREASE");
    expect(weights(t)).toEqual([12, 10, 10]);
    expect(goals(t)).toEqual([8, 12, 12]);
  });

  it("P8: machine with a learned ladder [20, 25], 20 x 12: 25 would give 3 reps, stage it", () => {
    const machine: EquipmentProfile = { equipment: "MACHINE", unit: "MACHINE_UNITS" };
    const t = suggestNextTarget(config({ equipmentType: "MACHINE" }), [flat("2026-12-18", 20, [12, 12, 12])], ladder([20, 25]), machine, ctx);
    expect(t.reason).toBe("STAGED_INCREASE");
    expect(weights(t)).toEqual([25, 20, 20]);
  });

  it("the next weight comes from the profile when the ladder has no step above", () => {
    const t = suggestNextTarget(config(), [flat("2026-12-18", 60, [12, 12, 12])], ladder([60]), barbell(TYPICAL), ctx);
    expect(weights(t)[0]).toBe(65);
  });

  it("assisted work is not staged: there is no comparable 1RM", () => {
    const assisted = config({ loadDirection: "ASSISTED", repRange: { min: 6, max: 10 }, equipmentType: "MACHINE" });
    const t = suggestNextTarget(assisted, [flat("2026-12-18", 40, [10, 10, 10])], ladder([30, 35, 40]), null, ctx);
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([35, 35, 35]);
  });
});

describe("staged increase over the next sessions (P5, P6)", () => {
  const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14] };
  const dumbbell = config({ equipmentType: "DUMBBELL" });
  const before = flat("2026-12-14", 10, [12, 12, 12]);

  it("P5: the raised set reached the minimum, so one more set goes up", () => {
    const last = mixed("2026-12-18", [[12, 9], [10, 12], [10, 12]]);
    const t = suggestNextTarget(dumbbell, [last, before], ladder([10, 12]), rack, ctx);
    expect(t.reason).toBe("STAGED_INCREASE");
    expect(weights(t)).toEqual([12, 12, 10]);
    expect(goals(t)).toEqual([10, 8, 12]);
  });

  it("P6: the raised set stayed under the minimum, so no other set goes up and the goal stays in range", () => {
    const last = mixed("2026-12-18", [[12, 6], [10, 12], [10, 12]]);
    const t = suggestNextTarget(dumbbell, [last, before], ladder([10, 12]), rack, ctx);
    expect(t.reason).toBe("STAGED_INCREASE");
    expect(weights(t)).toEqual([12, 10, 10]);
    expect(goals(t)).toEqual([8, 12, 12]);
  });

  it("with every set raised, normal double progression takes over", () => {
    const last = mixed("2026-12-18", [[12, 10], [12, 9], [12, 8]]);
    const t = suggestNextTarget(dumbbell, [last, before], ladder([10, 12]), rack, ctx);
    expect(t.reason).toBe("HOLD");
    expect(weights(t)).toEqual([12, 12, 12]);
    expect(goals(t)).toEqual([11, 10, 9]);
  });

  it("raising the last remaining set completes the stage", () => {
    const last = mixed("2026-12-18", [[12, 10], [12, 9], [10, 12]]);
    const t = suggestNextTarget(dumbbell, [last, before], ladder([10, 12]), rack, ctx);
    expect(weights(t)).toEqual([12, 12, 12]);
    expect(goals(t)).toEqual([11, 10, 8]);
  });

  it("an odd mix of weights that is not a staged jump is just held", () => {
    const last = mixed("2026-12-18", [[14, 12], [10, 12], [8, 12]]);
    const t = suggestNextTarget(dumbbell, [last, before], ladder([8, 10, 14]), rack, ctx);
    expect(t.reason).not.toBe("STAGED_INCREASE");
  });
});

describe("failed jump (P7)", () => {
  const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14] };
  const dumbbell = config({ equipmentType: "DUMBBELL" });

  it("P7: the raised set fell under the minimum twice in a row: offer going back", () => {
    const history = [
      mixed("2026-12-20", [[12, 6], [10, 12], [10, 12]]),
      mixed("2026-12-16", [[12, 6], [10, 12], [10, 12]]),
      flat("2026-12-12", 10, [12, 12, 12]),
    ];
    const t = suggestNextTarget(dumbbell, history, ladder([10, 12]), rack, { ...ctx, today: "2026-12-22" });
    expect(t.reason).toBe("FAILED_JUMP");
    expect(weights(t)).toEqual([12, 10, 10]);
    expect(t.offer).toEqual({
      kind: "FAILED_JUMP",
      sets: [
        { weight: 10, repGoal: 12 },
        { weight: 10, repGoal: 12 },
        { weight: 10, repGoal: 12 },
      ],
    });
  });

  it("a full raise that failed twice offers the previous weight", () => {
    const history = [flat("2026-12-20", 85, [7, 6, 5]), flat("2026-12-16", 85, [7, 7, 6]), flat("2026-12-12", 80, [12, 12, 12])];
    const t = suggestNextTarget(config(), history, ladder([75, 80, 85]), null, { ...ctx, today: "2026-12-22" });
    expect(t.reason).toBe("FAILED_JUMP");
    expect(t.offer).toMatchObject({ kind: "FAILED_JUMP" });
    expect(t.offer?.kind === "FAILED_JUMP" && weights(t.offer)).toEqual([80, 80, 80]);
  });

  it("a single bad session is not a failed jump", () => {
    const history = [flat("2026-12-20", 85, [7, 6, 5]), flat("2026-12-16", 85, [10, 9, 8]), flat("2026-12-12", 80, [12, 12, 12])];
    expect(suggestNextTarget(config(), history, ladder([75, 80, 85]), null, { ...ctx, today: "2026-12-22" }).reason).not.toBe("FAILED_JUMP");
  });

  it("without a lighter weight in the recent history there is nothing to go back to", () => {
    const history = [flat("2026-12-20", 85, [7, 6, 5]), flat("2026-12-16", 85, [7, 7, 6]), flat("2026-12-12", 85, [8, 8, 8])];
    expect(suggestNextTarget(config(), history, ladder([85]), null, { ...ctx, today: "2026-12-22" }).reason).not.toBe("FAILED_JUMP");
  });

  it("in assisted exercises going back means more assistance", () => {
    const assisted = config({ loadDirection: "ASSISTED", repRange: { min: 6, max: 10 }, equipmentType: "MACHINE" });
    const history = [flat("2026-12-20", 35, [5, 4, 3]), flat("2026-12-16", 35, [5, 5, 4]), flat("2026-12-12", 40, [10, 10, 10])];
    const t = suggestNextTarget(assisted, history, ladder([30, 35, 40]), null, { ...ctx, today: "2026-12-22" });
    expect(t.reason).toBe("FAILED_JUMP");
    expect(t.offer?.kind === "FAILED_JUMP" && weights(t.offer)).toEqual([40, 40, 40]);
  });
});

describe("TOP_SET_BACKOFF is never staged (P9, P45)", () => {
  const tsb = config({ setScheme: "TOP_SET_BACKOFF", repRange: { min: 6, max: 8 } });
  const last = mixed("2026-12-18", [[100, 8], [90, 6], [90, 6]]);

  it("P9: 105 still gives 6 reps: only the top set rises, back-offs follow from it", () => {
    const t = suggestNextTarget(tsb, [last], ladder([90, 100, 105]), null, ctx);
    expect(t.reason).toBe("INCREASE");
    expect(weights(t)).toEqual([105, 90, 90]);
    expect(goals(t)).toEqual([6, 6, 6]);
  });

  it("P45: a big jump raises the top set with the minimum as goal, no staging", () => {
    const t = suggestNextTarget(tsb, [last], ladder([90, 100, 125]), null, ctx);
    expect(t.reason).toBe("INCREASE");
    expect(t.offer).toBeUndefined();
    expect(weights(t)[0]).toBe(125);
    expect(goals(t)).toEqual([6, 6, 6]);
  });
});

describe("alerts that come with a confirmable suggestion", () => {
  it("failed jump, worsening, reset and change of range map to their alert codes", () => {
    const empty = { sets: [] };
    expect(alertsFromTarget("e1", { reason: "FAILED_JUMP", ...empty, offer: { kind: "FAILED_JUMP", sets: [] } }).map((a) => a.code)).toEqual(["FAILED_JUMP"]);
    expect(alertsFromTarget("e1", { reason: "RESET", ...empty, offer: { kind: "RESET", sets: [], because: "WORSENING" } }).map((a) => a.code)).toEqual(["WORSENING"]);
    expect(alertsFromTarget("e1", { reason: "RESET", ...empty, offer: { kind: "RESET", sets: [], because: "STALL" } }).map((a) => a.code)).toEqual(["RESET_SUGGESTED"]);
    expect(alertsFromTarget("e1", { reason: "STALL", ...empty, offer: { kind: "CHANGE_STIMULUS" } }).map((a) => a.code)).toEqual(["CHANGE_RANGE_OR_VARIANT"]);
    expect(alertsFromTarget("e1", { reason: "HOLD", ...empty })).toEqual([]);
  });
});
