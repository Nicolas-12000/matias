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

  it("less help in an assisted exercise is progress, not a bad day", () => {
    const history = [session("2026-12-20", 60, [10, 10, 10]), ...steady()];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toEqual(["LOW_PERFORMANCE"]);
    const assisted = { ...ctxOf("a", history), config: { ...config("a"), loadDirection: "ASSISTED" as const } };
    expect(fatigueSignals([assisted], TODAY).perContext.get("a")).toEqual([]);
  });

  it("a much bigger drop inside the session than usual is a signal", () => {
    const history = [session("2026-12-20", 80, [10, 8, 5]), ...steady().slice(0, 5)];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toContain("DROP_IN_SESSION");
  });

  it("a staged increase is not a drop: its sets have different weights", () => {
    const staged = (localDate: string): SessionResult => ({ localDate, sets: [[12, 8], [10, 12], [10, 12]].map(([weight, reps], i) => ({ setNumber: i + 1, weight: weight!, reps: reps! })) });
    const history = [session("2026-12-20", 12, [10, 9, 8]), staged("2026-12-17"), staged("2026-12-14")];
    expect(fatigueSignals([ctxOf("a", history)], TODAY).perContext.get("a")).toEqual([]);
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

describe("fatigue signal boundaries", () => {
  const signalsFor = (latest: SessionResult, rest = steady().slice(0, 5)) =>
    fatigueSignals([ctxOf("a", [latest, ...rest])], TODAY).perContext.get("a");

  it("a drop 15 points over your usual counts, 14 does not", () => {
    expect(signalsFor(session("2026-12-20", 80, [20, 18, 17]))).toContain("DROP_IN_SESSION");
    expect(signalsFor(session("2026-12-20", 80, [50, 46, 43]))).not.toContain("DROP_IN_SESSION");
  });

  it("a single set or a first set without reps has no drop", () => {
    expect(signalsFor(session("2026-12-20", 80, [10]))).not.toContain("DROP_IN_SESSION");
    expect(signalsFor(session("2026-12-20", 80, [0, 0, 0]))).not.toContain("DROP_IN_SESSION");
  });

  it("the drop is compared with your own usual drop, not with zero", () => {
    const usualDrop = [20, 17, 14, 11, 8].map((d) => session(`2026-12-${String(d).padStart(2, "0")}`, 80, [20, 17, 16]));
    expect(signalsFor(session("2026-12-20", 80, [20, 17, 16]), usualDrop)).not.toContain("DROP_IN_SESSION");
  });

  it("a 1RM 5 % under the median counts only past 5 %", () => {
    expect(signalsFor(session("2026-12-20", 76, [10, 10, 10]))).toContain("LOW_PERFORMANCE");
    expect(signalsFor(session("2026-12-20", 77, [10, 10, 10]))).not.toContain("LOW_PERFORMANCE");
  });

  it("needs at least three earlier sessions to know your level", () => {
    expect(signalsFor(session("2026-12-20", 60, [10, 10, 10]), steady().slice(0, 2))).not.toContain("LOW_PERFORMANCE");
    expect(signalsFor(session("2026-12-20", 60, [10, 10, 10]), steady().slice(0, 3))).toContain("LOW_PERFORMANCE");
  });

  it("the median of an even number of sessions is the mean of the middle two", () => {
    const four = [session("2026-12-17", 80, [10, 10, 10]), session("2026-12-14", 80, [10, 10, 10]), session("2026-12-11", 70, [10, 10, 10]), session("2026-12-08", 70, [10, 10, 10])];
    // mediana de 1RM = media de 93,3 y 106,7 = 100; 76 x 10 = 101,3 no cae más de 5 %; 70 x 10 = 93,3 sí.
    expect(signalsFor(session("2026-12-20", 76, [10, 10, 10]), four)).not.toContain("LOW_PERFORMANCE");
    expect(signalsFor(session("2026-12-20", 70, [10, 10, 10]), four)).toContain("LOW_PERFORMANCE");
  });

  it("no signals without history", () => {
    expect(fatigueSignals([ctxOf("a", [])], TODAY).perContext.get("a")).toEqual([]);
  });
});

describe("general deload boundaries", () => {
  const stalledEndingOn = (day: number) => [day, day - 3, day - 6].map((d) => session(`2026-12-${String(d).padStart(2, "0")}`, 80, [10, 9, 8]));
  const three = (day: number) => ["a", "b", "c"].map((id) => ctxOf(id, stalledEndingOn(day)));

  it("a context last trained exactly 7 days ago still belongs to the week; 8 days does not", () => {
    expect(fatigueSignals(three(13), TODAY).suggestDeload).toBe(true);
    expect(fatigueSignals(three(12), TODAY).suggestDeload).toBe(false);
  });

  it("needs at least three contexts in the week", () => {
    expect(fatigueSignals(three(20).slice(0, 2), TODAY).suggestDeload).toBe(false);
  });
});

describe("fatigue alerts", () => {
  it("an isolated signal asks to hold today; a deload suggestion goes apart", () => {
    expect(fatigueAlerts("a", ["LOW_PERFORMANCE"], false).map((a) => a.code)).toEqual(["HOLD_TODAY"]);
    expect(fatigueAlerts("a", [], true).map((a) => a.code)).toEqual(["DELOAD_SUGGESTED"]);
    expect(fatigueAlerts("a", [], false)).toEqual([]);
  });
});
