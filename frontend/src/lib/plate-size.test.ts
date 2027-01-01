// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { plateScale } from "./plate-size";

describe("the size of a drawn plate (REQ-GYM-14)", () => {
  it("goes down in even steps from the 25, and nothing is larger than it", () => {
    const sizes = [25, 20, 15, 10, 5, 2.5, 1.25].map((p) => plateScale(p, "KG"));
    expect(sizes[0]).toBe(1);
    sizes.slice(1).forEach((size, i) => { const drop = sizes[i]! - size; expect(drop).toBeGreaterThan(0.05); expect(drop).toBeLessThan(0.2); });
    expect(plateScale(100, "KG")).toBe(1);
  });

  it("measures pounds by what they weigh", () => {
    expect(plateScale(10, "LB")).toBeCloseTo(plateScale(4.5359237, "KG"));
    expect(plateScale(100, "LB")).toBe(1);
  });

  it("is rounded, so the server and the browser draw the same plate", () => {
    expect([20, 10, 2.5].map((p) => plateScale(p, "KG"))).toEqual([0.935, 0.76, 0.501]);
  });
});
