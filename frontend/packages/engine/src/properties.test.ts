// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildWeightLadder } from "./ladder";
import { suggestNextTarget } from "./suggest";
import type { RoutineExerciseConfig, SessionResult } from "./types";

/** Historiales con pesos que cambian entre sesiones, series incompletas y repeticiones fuera del rango. */
const sessionsArb = fc.array(
  fc.record({
    weight: fc.constantFrom(60, 65, 70, 75, 80, 85, 90),
    reps: fc.array(fc.integer({ min: 0, max: 15 }), { minLength: 1, maxLength: 3 }),
    excluded: fc.boolean(),
  }),
  { minLength: 1, maxLength: 7 },
);

const caseArb = fc.record({
  sessions: sessionsArb,
  scheme: fc.constantFrom("STRAIGHT" as const, "TOP_SET_BACKOFF" as const),
  sets: fc.integer({ min: 2, max: 4 }),
  gapDays: fc.integer({ min: 0, max: 20 }),
  deload: fc.boolean(),
  fatigue: fc.constantFrom("GOOD" as const, "NORMAL" as const, "TIRED" as const, undefined),
  ageBand: fc.constantFrom("UNDER_18" as const, "UNDER_40" as const, "FROM_40" as const, "FROM_60" as const, "FROM_70" as const, undefined),
});

const day = (offset: number) => new Date(Date.UTC(2026, 11, 15) + offset * 86_400_000).toISOString().slice(0, 10);

type Case = typeof caseArb extends fc.Arbitrary<infer T> ? T : never;

function build({ sessions, scheme, sets, gapDays, deload, fatigue, ageBand }: Case) {
  const config: RoutineExerciseConfig = {
    exerciseId: "e1",
    sets,
    repRange: { min: 8, max: 12 },
    setScheme: scheme,
    backoffPercent: 10,
    warmupEnabled: true,
    equipmentType: "BARBELL",
    measure: "REPS",
    loadDirection: "ADDED",
    laterality: "BILATERAL",
    bodyweightFactor: null,
  };
  // Más reciente primero, una cada 3 días.
  const history: SessionResult[] = sessions.map((s, i) => ({
    localDate: day(-3 * i),
    excluded: s.excluded,
    sets: s.reps.map((reps, k) => ({
      setNumber: k + 1,
      weight: scheme === "TOP_SET_BACKOFF" && k > 0 ? Math.floor(s.weight * 0.9) : s.weight,
      reps,
    })),
  }));
  const ladder = buildWeightLadder(history, 2.5);
  const context = { today: day(gapDays), phase: null, isDeload: deload, fatigue, ageBand };
  return { config, history, ladder, target: suggestNextTarget(config, history, ladder, null, context) };
}

/** Con una vuelta de pausa el motor baja solo; todas las demás bajadas son ofertas que la persona confirma. */
const WEIGHT_MAY_DROP = new Set(["RETURN_AFTER_BREAK"]);

describe("properties of suggestNextTarget (AGENTS.md §6)", () => {
  it("only a break lowers the working weight by itself; a failed jump goes back to a weight already used", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { config, history, ladder, target } = build(c);
        const counted = history.filter((s) => !s.excluded);
        const last = (counted.length > 0 ? counted : history)[0]!;
        const lastWork = last.sets.find((s) => s.setNumber === 1)?.weight ?? last.sets[0]!.weight;
        const top = target.sets[0]!.weight!;
        if (!WEIGHT_MAY_DROP.has(target.reason)) expect(top).toBeGreaterThanOrEqual(lastWork);
        if (target.offer?.kind === "FAILED_JUMP") expect(ladder.steps).toContain(target.offer.sets[0]!.weight!);
        expect(config.sets).toBeGreaterThan(0);
      }),
    );
  });

  it("the length matches and goals stay in the range, with any reason", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { config, target } = build(c);
        expect(target.sets.length).toBe(target.reason === "DELOAD" ? Math.ceil(config.sets / 2) : config.sets);
        for (const s of target.sets) {
          expect(s.repGoal).toBeGreaterThanOrEqual(8);
          expect(s.repGoal).toBeLessThanOrEqual(12);
        }
        for (const s of target.offer?.kind === "CHANGE_STIMULUS" ? [] : (target.offer?.sets ?? [])) {
          expect(s.repGoal).toBeGreaterThanOrEqual(8);
          expect(s.repGoal).toBeLessThanOrEqual(12);
        }
      }),
    );
  });

  it("in top set and backoff no later set weighs more than the top set", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { target } = build(c);
        const top = target.sets[0]!.weight!;
        for (const s of target.sets.slice(1)) expect(s.weight!).toBeLessThanOrEqual(top);
      }),
    );
  });

  it("an offered reset is always lighter than what is being suggested", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { target } = build(c);
        if (target.offer?.kind === "RESET") {
          expect(target.offer.sets[0]!.weight!).toBeLessThan(target.sets[0]!.weight!);
        }
      }),
    );
  });

  it("a tired day never raises the working weight", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        const { history, target } = build({ ...c, fatigue: "TIRED" });
        const counted = history.filter((s) => !s.excluded);
        const last = (counted.length > 0 ? counted : history)[0]!;
        const lastWork = last.sets.find((s) => s.setNumber === 1)?.weight ?? last.sets[0]!.weight;
        expect(target.sets[0]!.weight!).toBeLessThanOrEqual(lastWork);
      }),
    );
  });

  it("is deterministic", () => {
    fc.assert(
      fc.property(caseArb, (c) => {
        expect(build(c).target).toEqual(build(c).target);
      }),
    );
  });
});
