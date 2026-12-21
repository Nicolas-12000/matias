// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { progressionContextKey } from "./context";

describe("progression context key (P10)", () => {
  const base = { exerciseId: "bench", setScheme: "STRAIGHT" as const, repRange: { min: 3, max: 5 } };

  it("the same exercise with another range is another context", () => {
    expect(progressionContextKey(base, "BARBELL", null)).not.toBe(
      progressionContextKey({ ...base, repRange: { min: 8, max: 12 } }, "BARBELL", null),
    );
  });

  it("the gym only matters in machines and cables", () => {
    expect(progressionContextKey(base, "BARBELL", "g1")).toBe(progressionContextKey(base, "BARBELL", "g2"));
    expect(progressionContextKey(base, "MACHINE", "g1")).not.toBe(progressionContextKey(base, "MACHINE", "g2"));
    expect(progressionContextKey(base, "CABLE", "g1")).not.toBe(progressionContextKey(base, "CABLE", null));
  });
});
