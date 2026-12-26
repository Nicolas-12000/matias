// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { restAfterSet } from "./rest";

const reps = (max: number) => ({ measure: "REPS" as const, repRange: { min: 3, max } });
const auto = { chosen: null, compound: true, isWarmup: false };

describe("restAfterSet (REQ-REST-2)", () => {
  it("rests longer the heavier the work", () => {
    expect(restAfterSet(reps(5), auto)).toBe(180);
    expect(restAfterSet(reps(12), auto)).toBe(120);
    expect(restAfterSet(reps(12), { ...auto, compound: false })).toBe(90);
    expect(restAfterSet({ measure: "SECONDS", repRange: { min: 5, max: 5 } }, auto)).toBe(90);
  });
  it("follows what the person chose, also none", () => {
    expect(restAfterSet(reps(12), { ...auto, chosen: 240 })).toBe(240);
    expect(restAfterSet(reps(12), { ...auto, chosen: 0 })).toBe(0);
  });
  it("asks at most a minute after a warm-up", () => {
    expect(restAfterSet(reps(12), { ...auto, isWarmup: true })).toBe(60);
    expect(restAfterSet(reps(12), { ...auto, isWarmup: true, chosen: 30 })).toBe(30);
  });
});
