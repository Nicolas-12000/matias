// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { buildWeightLadder } from "./ladder";
import { bodyWeightTrend, computeStreak, muscleProgress, strengthChangeSince, weeklyEffectiveSets } from "./strength";
import { detectStall, suggestNextTarget } from "./suggest";
import { SYNTHETIC_CONFIG, SYNTHETIC_TODAY, syntheticHistory } from "./synthetic";
import { WARMUP_BY_COUNT } from "./thresholds";
import { computeWarmupSets } from "./warmup";

/** Presupuestos de AGENTS.md §10.8. Cada uno admite 20 % de holgura; se mide la mediana de varias corridas. */
const TOLERANCE = 1.2;

function medianMs(run: () => unknown, rounds = 21): number {
  run(); // calentamiento
  const times = Array.from({ length: rounds }, () => {
    const start = performance.now();
    run();
    return performance.now() - start;
  }).sort((a, b) => a - b);
  const median = times[Math.floor(rounds / 2)]!;
  console.info(`median ${median.toFixed(3)} ms`);
  return median;
}

const history = syntheticHistory();
const ladder = buildWeightLadder(history, 2.5);
const context = { today: SYNTHETIC_TODAY, phase: null, isDeload: false } as const;

// Stryker instrumenta el código y corre en paralelo: sus tiempos no miden nada útil.
describe.skipIf(Boolean(process.env.STRYKER_MUTATOR_WORKER))("performance budgets over five years of history", () => {
  it("the history is as large as the budget assumes", () => {
    expect(history.reduce((n, s) => n + s.sets.length, 0)).toBeGreaterThanOrEqual(40_000);
  });

  it("suggestNextTarget < 2 ms", () => {
    expect(medianMs(() => suggestNextTarget(SYNTHETIC_CONFIG, history, ladder, null, context))).toBeLessThan(2 * TOLERANCE);
  });

  it("detectStall < 2 ms", () => {
    expect(medianMs(() => detectStall(SYNTHETIC_CONFIG, history))).toBeLessThan(2 * TOLERANCE);
  });

  it("computeWarmupSets < 2 ms", () => {
    expect(medianMs(() => computeWarmupSets(100, WARMUP_BY_COUNT[4], ladder))).toBeLessThan(2 * TOLERANCE);
  });

  it("streak < 10 ms", () => {
    const weeks = Array.from({ length: 260 }, (_, i) => ({
      weekStart: new Date(Date.UTC(2021, 11, 20) + i * 7 * 86_400_000).toISOString().slice(0, 10),
      met: i % 9 !== 0,
      paused: i % 31 === 0,
    }));
    expect(medianMs(() => computeStreak(weeks, "2026-12-14"))).toBeLessThan(10 * TOLERANCE);
  });

  it("the full statistics < 50 ms", () => {
    const body = Array.from({ length: 1_825 }, (_, i) => ({
      localDate: new Date(Date.UTC(2021, 11, 17) + i * 86_400_000).toISOString().slice(0, 10),
      weightKg: 80 - i * 0.005,
    }));
    const entries = history.flatMap((s) => s.sets.map(() => ({ exerciseId: "bench" })));
    const muscles = new Map([["bench", [{ muscle: "CHEST" as const, role: "PRIMARY" as const }]]]);
    const run = () => {
      bodyWeightTrend(body, 75, SYNTHETIC_TODAY);
      strengthChangeSince(history, SYNTHETIC_CONFIG, "2026-11-17");
      weeklyEffectiveSets(entries, muscles);
      muscleProgress(new Map([["bench", 3]]), new Map([["bench", "CHEST" as const]]));
    };
    expect(medianMs(run)).toBeLessThan(50 * TOLERANCE);
  });
});
