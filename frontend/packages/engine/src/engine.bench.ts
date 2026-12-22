// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, test } from "vitest";
import { buildWeightLadder } from "./ladder";
import { suggestNextTarget } from "./suggest";
import { SYNTHETIC_CONFIG, SYNTHETIC_TODAY, syntheticHistory } from "./synthetic";
import { WARMUP_BY_COUNT } from "./thresholds";
import { computeWarmupSets } from "./warmup";

const history = syntheticHistory();
const ladder = buildWeightLadder(history, 2.5);

describe("engine over five years of history", () => {
  test("suggestNextTarget", async ({ bench }) => {
    await bench("suggestNextTarget", () => {
      suggestNextTarget(SYNTHETIC_CONFIG, history, ladder, null, { today: SYNTHETIC_TODAY, phase: null, isDeload: false });
    }).run();
  });
  test("computeWarmupSets", async ({ bench }) => {
    await bench("computeWarmupSets", () => {
      computeWarmupSets(100, WARMUP_BY_COUNT[4], ladder);
    }).run();
  });
  test("buildWeightLadder", async ({ bench }) => {
    await bench("buildWeightLadder", () => {
      buildWeightLadder(history, 2.5);
    }).run();
  });
});
