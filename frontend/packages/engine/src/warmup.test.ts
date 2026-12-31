// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { WARMUP_BY_COUNT } from "./thresholds";
import { chooseWarmupScheme, computeWarmupSets, estimateOneRepMax, type WarmupContext } from "./warmup";
import type { EquipmentProfile, RoutineExerciseConfig, WeightLadder } from "./types";

const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });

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

describe("estimateOneRepMax (Epley)", () => {
  it("case 15: one rep is the weight itself", () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
  });

  it("rounds to 0.1 and returns 0 without reps", () => {
    expect(estimateOneRepMax(85, 5)).toBe(99.2);
    expect(estimateOneRepMax(80, 0)).toBe(0);
  });
});

describe("chooseWarmupScheme (REQ-WARM)", () => {
  const bar: EquipmentProfile = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
  const pick = (over: Partial<RoutineExerciseConfig>, context: Partial<WarmupContext> = {}) =>
    chooseWarmupScheme(config(over), { compound: true, isFirstForPrimaryMuscleToday: true, workWeight: 100, profile: bar, ...context })
      .map((s) => `${s.percent}x${s.reps}`);

  it("ramps a heavy compound that opens its muscle, with one more step when heavy", () => {
    expect(pick({})).toEqual(["40x8", "60x5", "80x3"]);
    expect(pick({ repRange: { min: 3, max: 5 } })).toEqual(["40x8", "60x5", "80x3", "90x1"]);
  });

  it("asks less of a light bar, a second compound and isolations", () => {
    expect(pick({}, { workWeight: 40 })).toEqual(["50x8", "75x3"]);
    expect(pick({}, { isFirstForPrimaryMuscleToday: false })).toEqual(["75x4"]);
    expect(pick({}, { compound: false })).toEqual(["75x4"]);
    expect(pick({}, { compound: false, isFirstForPrimaryMuscleToday: false })).toEqual([]);
  });

  it("follows the number the person chose", () => {
    expect(pick({ warmupSets: 0 })).toEqual([]);
    expect(pick({ warmupSets: 2 }, { compound: false, isFirstForPrimaryMuscleToday: false })).toEqual(["50x8", "75x3"]);
    expect(pick({ warmupSets: 1 })).toEqual(["75x4"]);
  });

  it("a deload keeps half, rounded up, and never adds any (REQ-WARM-8)", () => {
    const deload = { isDeload: true };
    expect(pick({}, deload)).toEqual(["50x8", "75x3"]);
    expect(pick({ warmupSets: 4 }, deload)).toEqual(["50x8", "75x3"]);
    expect(pick({}, { ...deload, workWeight: 40 })).toEqual(["75x4"]);
    expect(pick({ warmupSets: 2 }, { ...deload, compound: false })).toEqual(["75x4"]);
    expect(pick({ warmupSets: 1 }, deload)).toEqual(["75x4"]);
    expect(pick({ warmupSets: 0 }, deload)).toEqual([]);
    expect(pick({ warmupEnabled: false }, deload)).toEqual([]);
  });

  it("is empty when disabled, assisted or timed", () => {
    expect(pick({ warmupEnabled: false, warmupSets: 3 })).toEqual([]);
    expect(pick({ loadDirection: "ASSISTED" })).toEqual([]);
    expect(pick({ measure: "SECONDS" })).toEqual([]);
  });
});

describe("computeWarmupSets", () => {
  it("case 13: three steps on 100", () => {
    expect(computeWarmupSets(100, WARMUP_BY_COUNT[3], ladder([100]))).toEqual([
      { weight: 40, reps: 8 },
      { weight: 60, reps: 5 },
      { weight: 80, reps: 3 },
    ]);
  });

  it("case 14: two steps on a 25 machine", () => {
    expect(computeWarmupSets(25, WARMUP_BY_COUNT[2], ladder([10, 15, 20, 25]))).toEqual([
      { weight: 10, reps: 8 },
      { weight: 20, reps: 3 },
    ]);
  });

  it("goes to the nearest weight, the lighter one in a tie and never the work itself (REQ-WARM-11)", () => {
    const rack = (weights: number[]): EquipmentProfile => ({ equipment: "DUMBBELL", unit: "KG", rack: weights });
    const one = (work: number, profile: EquipmentProfile) => computeWarmupSets(work, WARMUP_BY_COUNT[1], ladder([]), profile);
    expect(one(20, rack([10, 14, 16, 20]))).toEqual([{ weight: 14, reps: 4 }]);
    expect(one(22, rack([10, 14, 17, 22]))).toEqual([{ weight: 17, reps: 3 }]);
    expect(one(20, rack([10, 20]))).toEqual([{ weight: 10, reps: 4 }]);
    expect(one(12, rack([8, 10, 12]))).toEqual([{ weight: 8, reps: 4 }]);
    const bar: EquipmentProfile = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
    expect(one(65, bar)).toEqual([{ weight: 50, reps: 3 }]);
  });

  it("drops duplicates and anything not below the working weight", () => {
    expect(computeWarmupSets(20, WARMUP_BY_COUNT[2], ladder([10, 20], 10))).toEqual([{ weight: 10, reps: 8 }]);
    // 2,5 kg en una máquina: la mitad redondea a 0, y eso no es una aproximación.
    expect(computeWarmupSets(2.5, WARMUP_BY_COUNT[2], ladder([2.5]))).toEqual([]);
    expect(computeWarmupSets(0, WARMUP_BY_COUNT[2], ladder([]))).toEqual([]);
    expect(computeWarmupSets(100, [], ladder([100]))).toEqual([]);
  });

  it("a gap between the weights used does not make them too light (REQ-WARM-11)", () => {
    const weights = (work: number, steps: number[], increment: number | null = null) =>
      computeWarmupSets(work, WARMUP_BY_COUNT[3], ladder(steps, increment)).map((s) => s.weight);
    expect(weights(60, [30, 50, 55, 60])).toEqual([25, 35, 50]);
    expect(weights(40, [20, 40])).toEqual([15, 25, 30]);
    // Con el salto de la máquina puesto por la persona, solo salen pesos que existen.
    expect(weights(60, [30, 60], 10)).toEqual([20, 40, 50]);
  });

  it("property: strictly increasing and all below the working weight", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 400 }),
        fc.constantFrom(...WARMUP_BY_COUNT),
        fc.array(fc.integer({ min: 1, max: 400 }), { maxLength: 8 }),
        (work, scheme, raw) => {
          const steps = [...new Set(raw)].sort((a, b) => a - b);
          const sets = computeWarmupSets(work, scheme, ladder(steps));
          sets.forEach((s) => expect(s.weight).toBeLessThan(work));
          sets.slice(1).forEach((s, i) => expect(s.weight).toBeGreaterThan(sets[i]!.weight));
        },
      ),
    );
  });
});
