// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { fatigueAlerts, fatigueSignals, type ContextHistory } from "./fatigue";
import type { RoutineExerciseConfig, SessionResult } from "./types";

const config = (id: string): RoutineExerciseConfig => ({
  exerciseId: id,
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
});
const session = (localDate: string, weight: number, reps: number[], extra: Partial<SessionResult> = {}): SessionResult => ({
  localDate,
  sets: reps.map((r, i) => ({ setNumber: i + 1, weight, reps: r })),
  ...extra,
});
const TODAY = "2026-12-20";
// Seis sesiones estables a 80 x [10, 10, 10]
const steady = (): SessionResult[] =>
  [20, 17, 14, 11, 8, 5].map((d) => session(`2026-12-${String(d).padStart(2, "0")}`, 80, [10, 10, 10]));
const ctxOf = (id: string, history: SessionResult[]): ContextHistory => ({ key: id, config: config(id), history });

describe("fatigue signals", () => {
  it("no signal for a steady athlete", () => {
    const r = fatigueSignals([ctxOf("a", steady())], TODAY);
    expect(r.perContext.get("a")).toEqual([]);
    expect(r.suggestDeload).toBe(false);
  });

  it("a much bigger drop inside the session than usual is a signal", () => {
    const history = [session("2026-12-20", 80, [10, 8, 5]), ...steady().slice(0, 5)];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toContain("DROP_IN_SESSION");
  });

  it("a session more than 5 % under your median 1RM is a signal", () => {
    const history = [session("2026-12-20", 70, [10, 10, 10]), ...steady().slice(0, 5)];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toContain("LOW_PERFORMANCE");
  });

  it("a session closed as tired counts", () => {
    const history = [session("2026-12-20", 80, [10, 10, 10], { declaredFatigue: true }), ...steady().slice(0, 5)];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toContain("DECLARED_FATIGUE");
  });

  it("P17: 4 of 10 contexts stalled or worsening this week suggests a general deload", () => {
    const stalled = [20, 17, 14].map((d) => session(`2026-12-${d}`, 80, [10, 9, 8]));
    const ok = (i: number) => ctxOf(`ok${i}`, [session("2026-12-19", 60 + i, [10, 10, 10]), session("2026-12-12", 55 + i, [10, 10, 10])]);
    const contexts = [
      ...["s1", "s2", "s3", "s4"].map((id) => ctxOf(id, stalled)),
      ...Array.from({ length: 6 }, (_, i) => ok(i)),
    ];
    expect(fatigueSignals(contexts, TODAY).suggestDeload).toBe(true);
  });

  it("P17b: 3 of 10 is below the share: no deload", () => {
    const stalled = [20, 17, 14].map((d) => session(`2026-12-${d}`, 80, [10, 9, 8]));
    const ok = (i: number) => ctxOf(`ok${i}`, [session("2026-12-19", 60 + i, [10, 10, 10]), session("2026-12-12", 55 + i, [10, 10, 10])]);
    const contexts = [...["s1", "s2", "s3"].map((id) => ctxOf(id, stalled)), ...Array.from({ length: 7 }, (_, i) => ok(i))];
    expect(fatigueSignals(contexts, TODAY).suggestDeload).toBe(false);
  });

  it("P18: an excluded (incomplete) session is not compared", () => {
    const history = [session("2026-12-20", 50, [10], { excluded: true }), ...steady().slice(0, 5)];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toEqual([]);
  });
});

describe("fatigue alerts", () => {
  it("an isolated signal asks to hold today; a deload suggestion goes apart", () => {
    expect(fatigueAlerts("a", ["LOW_PERFORMANCE"], false).map((a) => a.code)).toEqual(["HOLD_TODAY"]);
    expect(fatigueAlerts("a", [], true).map((a) => a.code)).toEqual(["DELOAD_SUGGESTED"]);
    expect(fatigueAlerts("a", [], false)).toEqual([]);
  });
});
