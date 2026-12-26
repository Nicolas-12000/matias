// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { WARMUP_BY_COUNT } from "./thresholds";
import { computeWarmupSets } from "./warmup";
import type { EquipmentProfile } from "./types";

const barbell: EquipmentProfile = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
const ladder = { steps: [], increment: null };

describe("warm-ups with an equipment profile (P12)", () => {
  it("P12: 40 kg on a 20 kg bar gives 20 x 8, 30 x 3 and never 16", () => {
    expect(computeWarmupSets(40, WARMUP_BY_COUNT[2], ladder, barbell)).toEqual([
      { weight: 20, reps: 8 },
      { weight: 30, reps: 3 },
    ]);
  });

  it("working with the empty bar gets one short set with it (REQ-WARM-10)", () => {
    expect(computeWarmupSets(20, WARMUP_BY_COUNT[2], ladder, barbell)).toEqual([{ weight: 20, reps: 3 }]);
    expect(computeWarmupSets(20, [], ladder, barbell)).toEqual([]);
  });

  it("asks fewer reps when the empty bar is already close to the work weight", () => {
    expect(computeWarmupSets(25, WARMUP_BY_COUNT[2], ladder, barbell)).toEqual([{ weight: 20, reps: 3 }]);
    expect(computeWarmupSets(30, WARMUP_BY_COUNT[2], ladder, barbell)).toEqual([{ weight: 20, reps: 5 }]);
  });

  it("P13: 100 kg heavy gives 40, 60, 80, 90", () => {
    expect(computeWarmupSets(100, WARMUP_BY_COUNT[4], ladder, barbell).map((s) => s.weight)).toEqual([40, 60, 80, 90]);
  });

  it("dumbbells round down to the rack, not to 2.5", () => {
    const rack: EquipmentProfile = { equipment: "DUMBBELL", unit: "KG", rack: [8, 10, 12, 14, 16] };
    expect(computeWarmupSets(16, WARMUP_BY_COUNT[2], ladder, rack).map((s) => s.weight)).toEqual([8, 12]);
  });
});
