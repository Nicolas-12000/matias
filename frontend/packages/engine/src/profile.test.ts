// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import {
  estimateRepsAtWeight,
  minimumJump,
  plateBreakdown,
  possibleWeights,
  validateBarWeight,
  validatePlate,
  withPlate,
} from "./profile";
import type { EquipmentProfile } from "./types";

type Barbell = Extract<EquipmentProfile, { equipment: "BARBELL" }>;
const barbell = (plates: number[], barWeight = 20, unit: "KG" | "LB" = "KG"): Barbell => ({
  equipment: "BARBELL",
  unit,
  barWeight,
  plates,
});
const TYPICAL = [2.5, 5, 10, 15, 20];

describe("estimateRepsAtWeight", () => {
  it("P1: 1RM 84 at 65 kg gives 8 reps", () => expect(estimateRepsAtWeight(84, 65)).toBe(8));
  it("P2: 1RM 56 at 45 kg gives 7 reps", () => expect(estimateRepsAtWeight(56, 45)).toBe(7));
  it("P3: 1RM 56 at 42.5 kg gives 9 reps", () => expect(estimateRepsAtWeight(56, 42.5)).toBe(9));
  it("P11: the tolerance keeps an exact 6 from falling to 5", () => {
    expect(30 * (84 / 70 - 1)).toBeLessThan(6);
    expect(estimateRepsAtWeight(84, 70)).toBe(6);
    expect(estimateRepsAtWeight(84, 75)).toBe(3);
  });
  it("never goes below zero and ignores a weight of zero", () => {
    expect(estimateRepsAtWeight(50, 80)).toBe(0);
    expect(estimateRepsAtWeight(0, 40)).toBe(0);
    expect(estimateRepsAtWeight(50, 0)).toBe(0);
  });
});

describe("possible weights and minimum jump", () => {
  it("P19: typical plates in kg with a 20 kg bar step by 5", () => {
    expect(possibleWeights(barbell(TYPICAL), 40)).toEqual([20, 25, 30, 35, 40]);
    expect(minimumJump(barbell(TYPICAL))).toBe(5);
  });
  it("P20: with a 1.25 plate the step is 2.5", () => {
    expect(possibleWeights(barbell([1.25, ...TYPICAL]), 30)).toEqual([20, 22.5, 25, 27.5, 30]);
    expect(minimumJump(barbell([1.25, ...TYPICAL]))).toBe(2.5);
  });
  it("P21c: a custom 0.5 plate gives a jump of 1", () => {
    expect(minimumJump(barbell([0.5, ...TYPICAL]))).toBe(1);
  });
  it("an empty bar is always possible, even without plates", () => {
    expect(possibleWeights(barbell([], 15), 100)).toEqual([15]);
    expect(minimumJump(barbell([]))).toBeNull();
  });
  it("dumbbells use the rack, bodyweight uses zero plus the added loads", () => {
    const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14] };
    expect(possibleWeights(rack, 12)).toEqual([8, 10, 12]);
    const body: EquipmentProfile = { equipment: "BODYWEIGHT", unit: "KG", addedLoads: [5, 10] };
    expect(possibleWeights(body, 100)).toEqual([0, 5, 10]);
  });
  it("machines have no profile list: they are learned", () => {
    expect(possibleWeights({ equipment: "MACHINE", unit: "MACHINE_UNITS" }, 100)).toEqual([]);
  });
});

describe("plateBreakdown", () => {
  it("P21: 72.5 kg with the 1.25 plate is 20 + 5 + 1.25 per side", () => {
    expect(plateBreakdown(72.5, barbell([1.25, 2.5, 5, 10, 15, 20]))).toEqual([20, 5, 1.25]);
  });
  it("P21b: custom 40 and 45 plates, 130 kg is 45 + 10 per side", () => {
    expect(plateBreakdown(130, barbell([...TYPICAL, 40, 45]))).toEqual([45, 10]);
  });
  it("P26: 110 kg is a single 45 per side", () => {
    expect(plateBreakdown(110, barbell([...TYPICAL, 40, 45]))).toEqual([45]);
  });
  it("the bar alone needs no plates", () => expect(plateBreakdown(20, barbell(TYPICAL))).toEqual([]));
  it("returns null when the weight cannot be built or is under the bar", () => {
    expect(plateBreakdown(22, barbell(TYPICAL))).toBeNull();
    expect(plateBreakdown(15, barbell(TYPICAL))).toBeNull();
  });
});

describe("custom values", () => {
  it("P21d and P27: a plate must weigh between 0.25 and 100", () => {
    expect(validatePlate(0, [])).toEqual({ ok: false, code: "PLATE_OUT_OF_RANGE" });
    expect(validatePlate(300, [])).toEqual({ ok: false, code: "PLATE_OUT_OF_RANGE" });
    expect(validatePlate(150, [])).toEqual({ ok: false, code: "PLATE_OUT_OF_RANGE" });
    expect(validatePlate(0.25, [])).toEqual({ ok: true });
    expect(validatePlate(100, [])).toEqual({ ok: true });
  });
  it("allows at most two decimals and rejects duplicates", () => {
    expect(validatePlate(1.255, [])).toEqual({ ok: false, code: "PLATE_TOO_PRECISE" });
    expect(validatePlate(5, [2.5, 5])).toEqual({ ok: false, code: "PLATE_DUPLICATE" });
  });
  it("the bar weighs between 0 and 50", () => {
    expect(validateBarWeight(0)).toEqual({ ok: true });
    expect(validateBarWeight(50)).toEqual({ ok: true });
    expect(validateBarWeight(-1)).toEqual({ ok: false, code: "BAR_OUT_OF_RANGE" });
    expect(validateBarWeight(50.5)).toEqual({ ok: false, code: "BAR_OUT_OF_RANGE" });
  });
  it("withPlate keeps the list sorted and ignores invalid or duplicate values", () => {
    expect(withPlate([5, 2.5], 10)).toEqual([2.5, 5, 10]);
    expect(withPlate([5, 2.5], 5)).toEqual([2.5, 5]);
    expect(withPlate([5, 2.5], 0)).toEqual([2.5, 5]);
  });
});
