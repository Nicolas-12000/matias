// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { MAX_STEPS, pawTrail } from "./trail";

const [WIDTH, HEIGHT] = [888, 600];
/** El espacio que queda según cuántas líneas ocupa la frase. */
const HEIGHTS = [500, 560, HEIGHT, 700];

it("leaves one step per week, up to the last ones that fit, inside its box and without touching (REQ-SHARE-2)", () => {
  for (const height of HEIGHTS) for (let weeks = 1; weeks <= MAX_STEPS + 1; weeks += 1) {
    const trail = pawTrail(weeks, WIDTH, height);
    expect(trail).toHaveLength(Math.min(weeks, MAX_STEPS));
    expect(trail[0]!.radius).toBeGreaterThan(30);
    trail.forEach((a, i) => {
      expect(Math.min(a.x, a.y, WIDTH - a.x, height - a.y)).toBeGreaterThanOrEqual(a.radius - 1);
      for (const b of trail.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * a.radius);
    });
  }
});

it("walks up: the last week is above the first one", () => {
  for (const weeks of [2, 5, MAX_STEPS]) {
    const trail = pawTrail(weeks, WIDTH, HEIGHT);
    expect(trail.at(-1)!.y).toBeLessThan(trail[0]!.y);
  }
});
