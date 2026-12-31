// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { relativeStrengthAdjusted } from "./strength";
import { convertWorkingWeight, toKg } from "./units";
import type { EquipmentProfile } from "./types";

// Barra de 45 lb con discos de 2,5 lb (P47)
const barLb: EquipmentProfile = {
  equipment: "BARBELL",
  unit: "LB",
  barWeight: 45,
  plates: [2.5, 5, 10, 25, 35, 45],
};

describe("toKg", () => {
  it("una serie en KG vale lo mismo en kg", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 1000, noNaN: true }), (w) => { expect(toKg(w, "KG")).toBe(w); }),
    );
  });

  it("P48: 135 lb son ≈ 61,2 kg", () => {
    expect(toKg(135, "LB")).toBeCloseTo(61.2, 1);
  });
});

describe("convertWorkingWeight", () => {
  it("P47: 60 kg con barra de 45 lb y discos de 2,5 lb dan 130 lb", () => {
    expect(convertWorkingWeight(60, "KG", "LB", barLb)).toBe(130);
  });

  it("misma unidad: no cambia el peso", () => {
    expect(convertWorkingWeight(60, "KG", "KG", null)).toBe(60);
  });

  it("convertir y redondear nunca da más que el original", () => {
    fc.assert(
      fc.property(fc.integer({ min: 20, max: 300 }), (kg) => {
        const lb = convertWorkingWeight(kg, "KG", "LB", barLb);
        expect(toKg(lb, "LB")).toBeLessThanOrEqual(kg + 1e-9);
      }),
    );
  });
});

describe("relativeStrengthAdjusted", () => {
  it("with exponent 1 it equals the simple relative strength", () => {
    fc.assert(
      fc.property(fc.integer({ min: 20, max: 400 }), fc.integer({ min: 40, max: 160 }), (oneRepMax, bw) => {
        expect(Math.abs(relativeStrengthAdjusted(oneRepMax, bw, 1) - oneRepMax / bw)).toBeLessThan(1e-9);
      }),
    );
  });
});
