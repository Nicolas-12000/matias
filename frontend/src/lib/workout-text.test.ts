// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WorkoutExercise } from "@matias/local-db";
import { describe, expect, it } from "vitest";
import { dayOfWeek, localDate, reasonOf, setsText, weekStart } from "./workout-text";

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
