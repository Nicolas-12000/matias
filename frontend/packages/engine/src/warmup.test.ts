// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { chooseWarmupScheme, computeWarmupSets, estimateOneRepMax } from "./warmup";
import type { RoutineExerciseConfig, WeightLadder } from "./types";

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

describe("chooseWarmupScheme", () => {
  it("is FULL for the first barbell exercise of a primary muscle", () => {
    expect(chooseWarmupScheme(config(), true)).toBe("FULL");
  });

  it("is SHORT otherwise", () => {
    expect(chooseWarmupScheme(config(), false)).toBe("SHORT");
    expect(chooseWarmupScheme(config({ equipmentType: "MACHINE" }), true)).toBe("SHORT");
  });

  it("is NONE when disabled, assisted or timed", () => {
    expect(chooseWarmupScheme(config({ warmupEnabled: false }), true)).toBe("NONE");
    expect(chooseWarmupScheme(config({ loadDirection: "ASSISTED" }), true)).toBe("NONE");
    expect(chooseWarmupScheme(config({ measure: "SECONDS" }), true)).toBe("NONE");
  });
});

describe("computeWarmupSets", () => {
  it("case 13: FULL on 100", () => {
    expect(computeWarmupSets(100, "FULL", ladder([100]))).toEqual([
      { weight: 40, reps: 8 },
      { weight: 55, reps: 5 },
      { weight: 70, reps: 3 },
      { weight: 85, reps: 1 },
    ]);
  });

  it("case 14: SHORT on a 25 machine", () => {
    expect(computeWarmupSets(25, "SHORT", ladder([10, 15, 20, 25]))).toEqual([
      { weight: 10, reps: 8 },
      { weight: 15, reps: 3 },
    ]);
  });

  it("drops duplicates and anything not below the working weight", () => {
    expect(computeWarmupSets(20, "SHORT", ladder([10, 20]))).toEqual([{ weight: 10, reps: 8 }]);
    // 2,5 kg en una máquina: la mitad redondea a 0, y eso no es una aproximación.
    expect(computeWarmupSets(2.5, "SHORT", ladder([2.5]))).toEqual([]);
    expect(computeWarmupSets(0, "SHORT", ladder([]))).toEqual([]);
    expect(computeWarmupSets(100, "NONE", ladder([100]))).toEqual([]);
  });

  it("property: strictly increasing and all below the working weight", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 400 }),
        fc.constantFrom("FULL" as const, "SHORT" as const),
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
