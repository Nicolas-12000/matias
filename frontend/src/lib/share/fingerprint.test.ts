// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { fingerprint, MAX_RINGS, type Mark } from "./fingerprint";

const marks = (n: number, group: Mark["group"] = "CHEST", exercise = "press"): Mark[] => Array.from({ length: n }, () => ({ group, exercise, load: 500 }));

describe("the drawing of a Huella (REQ-SHARE-2)", () => {
  it("adds a ring per set, up to a limit, and always gives the same drawing", () => {
    expect(fingerprint([], 60)).toEqual([]);
    expect(fingerprint(marks(3), 60)).toHaveLength(3);
    expect(fingerprint(marks(500), 60)).toHaveLength(MAX_RINGS);
    expect(fingerprint(marks(9), 60)).toEqual(fingerprint(marks(9), 60));
  });

  it("never crosses its rings and fits in its circle", () => {
    const rings = fingerprint([...marks(20), ...marks(30, "LEGS", "sentadilla"), ...marks(11, "BACK", "remo")], 90);
    rings.slice(1).forEach((ring, i) => ring.forEach((radius, s) => expect(radius).toBeGreaterThan(rings[i]![s]!)));
    expect(Math.max(...rings.flat())).toBe(1);
  });

  it("changes with what was lifted and with whose it is, without crossing", () => {
    const heavy = marks(5).map((m) => ({ ...m, load: 1500 }));
    expect(fingerprint([...marks(5), ...heavy], 60)).not.toEqual(fingerprint([...heavy, ...marks(5)], 60));
    const mine = fingerprint(marks(9), 60, MAX_RINGS, "one");
    expect(mine).not.toEqual(fingerprint(marks(9), 60, MAX_RINGS, "other"));
    mine.slice(1).forEach((ring, i) => ring.forEach((radius, s) => expect(radius).toBeGreaterThan(mine[i]![s]!)));
  });

  it("changes with the exercise and with the order", () => {
    expect(fingerprint(marks(5), 60)).not.toEqual(fingerprint(marks(5, "CHEST", "aperturas"), 60));
    expect(fingerprint([...marks(3), ...marks(3, "LEGS")], 60)).not.toEqual(fingerprint([...marks(3, "LEGS"), ...marks(3)], 60));
  });
});
