// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WorkoutExercise } from "@matias/local-db";
import { describe, expect, it } from "vitest";
import { alertText, dayOfWeek, localDate, reasonOf, restClock, setsText, shownRest, weekStart } from "./workout-text";

const exercise = (over: Partial<WorkoutExercise>): WorkoutExercise =>
  ({ reason: "HOLD", target: { sets: [], reason: "HOLD" }, config: { sets: 3, repRange: { min: 8, max: 12 } }, rows: [45, 40, 40].map((weight) => ({ weight })), ...over }) as WorkoutExercise;

describe("reasonOf", () => {
  it("holding has no chip (P40)", () => expect(reasonOf(exercise({}))).toBeNull());
  it("a staged increase says how many sets already went up", () =>
    expect(reasonOf(exercise({ reason: "STAGED_INCREASE" }))?.chip).toBe("Escalonado 1/3"));
  it("a failed jump names the weight to go back to", () =>
    expect(reasonOf(exercise({ reason: "FAILED_JUMP", target: { reason: "FAILED_JUMP", sets: [], offer: { kind: "FAILED_JUMP", sets: [{ weight: 62.5, repGoal: 12 }] } } }))?.chip).toBe("Vuelve a 62,5"));
});

describe("local dates", () => {
  it("Sunday closes the week that started on Monday", () => {
    expect(weekStart("2026-12-20")).toBe("2026-12-14");
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(dayOfWeek(new Date(2026, 11, 20))).toBe(7);
  });
  it("uses the day of the phone, not UTC", () => expect(localDate(new Date(2026, 11, 21, 23, 59))).toBe("2026-12-21"));
});

it("done sets read as one line, grouped by weight and by side", () => {
  const set = (setNumber: number, weight: number, reps: number, side: "LEFT" | "RIGHT" | null = null) => ({ setNumber, side, weight, unit: "KG" as const, reps, durationSeconds: null });
  expect(setsText([set(1, 62.5, 12), set(2, 62.5, 10), set(3, 60, 12)], "REPS")).toBe("62,5 kg × 12, 10 · 60 kg × 12");
  expect(setsText([set(1, 20, 9, "RIGHT"), set(1, 20, 10, "LEFT"), set(2, 20, 8, "LEFT"), set(2, 20, 8, "RIGHT")], "REPS")).toBe("20 kg × 10/9, 8/8");
  expect(setsText([set(1, 0, 8), set(2, 0, 7)], "REPS")).toBe("8, 7 reps");
});

describe("the last set was out of the range (REQ-ENG-11)", () => {
  const say = (reps: number, over: { equipmentType?: string; loadDirection?: string; bodyweightFactor?: number | null; weights?: Array<number | null>; measure?: string; finished?: boolean } = {}) => {
    const { weights = [60, 60], finished = false, ...config } = over;
    const ex = exercise({ unit: "KG", config: { sets: 2, repRange: { min: 6, max: 10 }, measure: "REPS", equipmentType: "BARBELL", loadDirection: "ADDED", bodyweightFactor: null, ...config } as never, rows: weights.map((weight, i) => ({ setNumber: i + 1, weight, saved: i === 0 ? {} : null })) as never });
    return alertText(ex, { code: reps < 6 ? "BELOW_RANGE" : "ABOVE_RANGE", exerciseId: "x", params: { setNumber: 1, reps, min: 6, max: 10 } }, finished);
  };
  it("names the range of that exercise and says what to do next", () => {
    expect(say(4)).toBe("Hiciste 4 reps y la meta es de 6 a 10. Baja un poco el peso y la siguiente te sale.");
    expect(say(14)).toContain("sube un poco el peso");
  });
  it("speaks of next time after the last set", () => expect(say(4, { finished: true })).toContain("la próxima vez vas por 6"));
  it("says the weight when the next set already moved the right way", () => {
    expect(say(4, { weights: [60, 50] })).toContain("La siguiente ya queda con 50 kg.");
    expect(say(14, { weights: [60, 50] })).toContain("sube un poco el peso");
  });
  it("turns around with assistance and names the added weight", () => {
    expect(say(4, { loadDirection: "ASSISTED", bodyweightFactor: 1, equipmentType: "MACHINE", weights: [20, 20] })).toContain("Sube un poco la ayuda");
    expect(say(14, { equipmentType: "BODYWEIGHT", bodyweightFactor: 1, weights: [0, 0] })).toContain("suma un poco de lastre");
    expect(say(4, { equipmentType: "BODYWEIGHT", weights: [0, 0] })).toContain("Descansa un poco más");
    expect(say(4, { equipmentType: "BODYWEIGHT", bodyweightFactor: 1, weights: [5, 0] })).toContain("sin lastre");
  });
  it("has no weight to change in timed exercises", () => expect(say(14, { measure: "SECONDS", weights: [0, 0] })).toContain("puedes parar en 10"));
});

it("the rest is shown by seconds and, at the end, by tenths (REQ-REST-3)", () => {
  expect([120_000, 119_001, 61_000, 10_000, 9_940, 9_400, 50, 0].map((ms) => restClock(shownRest(ms)))).toEqual(["2:00", "2:00", "1:01", "0:10", "0:10", "0:09,4", "0:00,1", "0:00,0"]);
});
