// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { computeWarmupSets } from "./warmup";
import type { EquipmentProfile } from "./types";

const barbell: EquipmentProfile = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
const ladder = { steps: [], increment: null };

describe("warm-ups with an equipment profile (P12)", () => {
  it("P12: 40 kg on a 20 kg bar gives 20 x 8, 25 x 3, 30 x 1 and never 16", () => {
    expect(computeWarmupSets(40, "FULL", ladder, barbell)).toEqual([
      { weight: 20, reps: 8 },
      { weight: 25, reps: 3 },
      { weight: 30, reps: 1 },
    ]);
  });

  it("P13: 100 kg full gives 40, 55, 70, 85", () => {
    expect(computeWarmupSets(100, "FULL", ladder, barbell).map((s) => s.weight)).toEqual([40, 55, 70, 85]);
  });

  it("dumbbells round down to the rack, not to 2.5", () => {
    const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14, 16] };
    expect(computeWarmupSets(16, "SHORT", ladder, rack).map((s) => s.weight)).toEqual([8, 12]);
  });
});
