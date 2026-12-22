// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { computeLongestStreak, medianChangeByWeek } from "./strength";

describe("medianChangeByWeek", () => {
  it("takes the median change and keeps the last known value of a skipped week", () => {
    expect(medianChangeByWeek([[100, 110, null], [50, 50, 60], [200, 240, 240]])).toEqual([0, 10.000000000000009, 19.999999999999996]);
  });
  it("a new exercise counts from its second week", () => {
    expect(medianChangeByWeek([[100, 120, 120, 120], [null, null, 40, 40]]).map((v) => Math.round(v!))).toEqual([0, 20, 20, 10]);
  });
  it("is null before any data and empty without exercises", () => {
    expect(medianChangeByWeek([[null, 80]])).toEqual([null, 0]);
    expect(medianChangeByWeek([])).toEqual([]);
  });
});

it("the longest streak survives a pause and ends with a missed week", () => {
  const week = (kind: "met" | "missed" | "paused") => ({ met: kind === "met", paused: kind === "paused" });
  expect(computeLongestStreak((["met", "met", "paused", "met", "missed", "met"] as const).map(week))).toBe(3);
  expect(computeLongestStreak([])).toBe(0);
});
