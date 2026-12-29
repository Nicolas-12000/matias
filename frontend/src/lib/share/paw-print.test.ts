// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { effortOf, MAX_DOTS, MIN_DOTS, pawPrint, type Mark, type Shape } from "./paw-print";

const nosePrint = (some: Mark[], seed?: string, shape: Shape = "nose") => pawPrint(some, shape, seed);
const marks = (n: number, exercise = "press", effort = 70, reps = 10): Mark[] => Array.from({ length: n }, () => ({ group: "CHEST", exercise, effort, reps }));

describe("the drawing of a Huella (REQ-SHARE-2)", () => {
  it("has a dot per repetition, several when there are few and a limit when there are many", () => {
    expect(nosePrint([])).toEqual([]);
    expect(nosePrint(marks(2, "press", 70, 0))).toEqual([]);
    expect(nosePrint(marks(26))).toHaveLength(260);
    expect(nosePrint(marks(1)).length).toBeGreaterThanOrEqual(MIN_DOTS);
    expect(nosePrint(marks(500))).toHaveLength(MAX_DOTS);
  });

  it("never lets two dots touch, and stays in its circle", () => {
    for (const [some, shape] of [marks(1), marks(26), marks(500)].flatMap((m) => [[m, "nose"], [m, "paw"]] as const)) {
      const dots = nosePrint(some, "one", shape);
      dots.forEach((a, i) => {
        expect(Math.hypot(a.x, a.y) + a.r).toBeLessThanOrEqual(1);
        for (const b of dots.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r) throw new Error(`dots touch at ${i} (${shape}): ${Math.hypot(a.x - b.x, a.y - b.y)} < ${a.r + b.r}`);
      });
    }
  });

  it("draws the paw as one big pad and four toes apart from each other", () => {
    const dots = nosePrint(marks(26), "one", "paw");
    const groups: typeof dots[] = [];
    for (const d of dots) {
      const near = groups.filter((g) => g.some((o) => Math.hypot(o.x - d.x, o.y - d.y) < 0.15));
      near.forEach((g) => groups.splice(groups.indexOf(g), 1));
      groups.push([d, ...near.flat()]);
    }
    expect(groups).toHaveLength(5);
    expect(Math.max(...groups.map((g) => g.length))).toBeGreaterThan(100);
  });

  it("turns by the golden angle from one dot to the next", () => {
    const [, , a, b] = nosePrint(marks(26));
    const turn = Math.abs(Math.atan2(b!.y, b!.x) - Math.atan2(a!.y, a!.x));
    expect(Math.min(turn, 2 * Math.PI - turn)).toBeCloseTo((137.50776 * Math.PI) / 180, 4);
  });

  it("draws more weight larger, and changes the stroke with the exercise", () => {
    const dots = nosePrint([...marks(10, "press", 90), ...marks(10, "press", 40), ...marks(10, "remo", 90)]);
    expect(dots[0]!.r).toBeGreaterThan(dots[150]!.r);
    expect([dots[0]!.ring, dots[299]!.ring]).toEqual([false, true]);
    expect(new Set(nosePrint(marks(3)).map((d) => d.ring)).size).toBe(2);
  });

  it("gives the same drawing for the same data and another one for another person", () => {
    expect(nosePrint(marks(20), "one")).toEqual(nosePrint(marks(20), "one"));
    expect(nosePrint(marks(20), "one")).not.toEqual(nosePrint(marks(20), "other"));
  });

  it("counts time in groups of seconds and bodyweight by its repetitions", () => {
    expect(effortOf({ weight: 0, unit: "KG", durationSeconds: 42 })).toEqual({ effort: 10, reps: 9 });
    expect(effortOf({ weight: 50, unit: "KG", reps: 8 })).toEqual({ effort: 60, reps: 8 });
  });
});
