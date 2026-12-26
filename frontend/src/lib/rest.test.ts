// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WorkoutExercise } from "@matias/local-db";
import { describe, expect, it } from "vitest";
import { currentRest } from "./rest";
import { restText } from "./workout-text";

const row = (setNumber: number, at: string | null, side: string | null = null, isWarmup = false) =>
  ({ setNumber, side, isWarmup, saved: at && { id: `s${at}`, performedAt: `2026-12-25T10:0${at}:00Z` } });
const exercise = (rows: unknown[], warmups: unknown[] = [], work = 120) => ({ rows, warmups, rest: { work, warmup: 60 } }) as unknown as WorkoutExercise;
const at = (minute: number) => Date.parse(`2026-12-25T10:0${minute}:00Z`);

describe("currentRest (REQ-REST)", () => {
  it("counts from the last set saved, warm-up or not", () => {
    expect(currentRest([exercise([row(1, null)], [row(1, "1", null, true)])])).toEqual({ setId: "s1", until: at(2), seconds: 60 });
    expect(currentRest([exercise([row(1, "3"), row(2, null)], [row(1, "1", null, true)])])).toEqual({ setId: "s3", until: at(5), seconds: 120 });
  });
  it("does not count between warm-ups, only after the last one", () => {
    const warmups = (second: string | null) => [row(1, "1", null, true), row(2, second, null, true)];
    expect(currentRest([exercise([row(1, null)], warmups(null))])).toBeNull();
    expect(currentRest([exercise([row(1, null)], warmups("2"))])).toMatchObject({ setId: "s2", seconds: 60 });
  });
  it("is not there between sides, without rest, before starting or at the end", () => {
    expect(currentRest([exercise([row(1, "1", "LEFT"), row(1, null, "RIGHT")])])).toBeNull();
    expect(currentRest([exercise([row(1, "1"), row(2, null)], [], 0)])).toBeNull();
    expect(currentRest([exercise([row(1, null)])])).toBeNull();
    expect(currentRest([exercise([row(1, "1")])])).toBeNull();
  });
  it("is said in short words", () => {
    expect([45, 60, 90, 125].map(restText)).toEqual(["45 s", "1 min", "1:30 min", "2:05 min"]);
  });
});
