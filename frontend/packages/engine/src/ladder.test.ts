// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  buildWeightLadder,
  computeBackoffWeight,
  nextLadderStep,
  previousLadderStep,
  roundDownToLadder,
} from "./ladder";
import type { SessionResult, WeightLadder } from "./types";

const ladder = (steps: number[], increment: number | null = null): WeightLadder => ({ steps, increment });

describe("buildWeightLadder", () => {
  it("collects every distinct weight the person logged, ascending", () => {
    const history: SessionResult[] = [
      { localDate: "2026-12-10", sets: [{ setNumber: 1, weight: 80, reps: 10 }, { setNumber: 2, weight: 75, reps: 9 }] },
      { localDate: "2026-12-03", sets: [{ setNumber: 1, weight: 80, reps: 8 }] },
    ];
    expect(buildWeightLadder(history, 2.5)).toEqual({ steps: [75, 80], increment: 2.5 });
  });

  it("is empty without history", () => {
    expect(buildWeightLadder([], null)).toEqual({ steps: [], increment: null });
  });
});

describe("nextLadderStep and previousLadderStep", () => {
  it("returns the nearest step above", () => {
    expect(nextLadderStep(ladder([75, 80, 85]), 80)).toBe(85);
    expect(nextLadderStep(ladder([75, 80, 85]), 77)).toBe(80);
  });

  it("falls back to the increment above the top step, then to null", () => {
    expect(nextLadderStep(ladder([80], 2.5), 80)).toBe(82.5);
    expect(nextLadderStep(ladder([80]), 80)).toBeNull();
  });

  it("returns the nearest step below, or null at the bottom", () => {
    expect(previousLadderStep(ladder([75, 80, 85]), 80)).toBe(75);
    expect(previousLadderStep(ladder([75, 80, 85]), 75)).toBeNull();
  });
});

describe("roundDownToLadder", () => {
  it("picks the highest step not above the value", () => {
    expect(roundDownToLadder(ladder([20, 25]), 22.5)).toBe(20);
    expect(roundDownToLadder(ladder([10, 15, 20, 25]), 12.5)).toBe(10);
  });

  it("rounds to multiples of the increment, or 2.5, when no step is low enough", () => {
    expect(roundDownToLadder(ladder([100]), 90)).toBe(90);
    expect(roundDownToLadder(ladder([100]), 94.4)).toBe(92.5);
    expect(roundDownToLadder(ladder([], 2), 7)).toBe(6);
  });

  it("never returns less than zero", () => {
    expect(roundDownToLadder(ladder([]), 1)).toBe(0);
    expect(roundDownToLadder(ladder([]), -5)).toBe(0);
  });
});

describe("computeBackoffWeight", () => {
  it("case 7: no step at or below 90, so it rounds to multiples of 2.5", () => {
    expect(computeBackoffWeight(100, 10, ladder([100]))).toBe(90);
  });

  it("case 8: roundDown(94.5) lands on 90", () => {
    expect(computeBackoffWeight(105, 10, ladder([90, 100, 105]))).toBe(90);
  });

  it("case 10: machine steps", () => {
    expect(computeBackoffWeight(25, 10, ladder([20, 25]))).toBe(20);
  });

  it("property: a backoff set never weighs more than the top set", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 400 }),
        fc.integer({ min: 5, max: 30 }),
        fc.array(fc.integer({ min: 1, max: 400 }), { maxLength: 8 }),
        (top, percent, raw) => {
          const steps = [...new Set(raw)].sort((a, b) => a - b);
          expect(computeBackoffWeight(top, percent, ladder(steps))).toBeLessThanOrEqual(top);
        },
      ),
    );
  });
});
