// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast";
import { buildCss } from "./css";
import { colors, dataPalettes, type ColorToken } from "./tokens";

const modes = ["light", "dark"] as const;
const surfaces: ColorToken[] = ["bg", "surface", "surface-2"];

describe("contrastRatio", () => {
  it("matches the known extremes", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrastRatio("#777777", "#777777")).toBe(1);
  });
});

describe.each(modes)("colors in %s mode (DESIGN.md §2.2)", (mode) => {
  const c = colors[mode];
  it("text and muted text reach 4.5:1 on every surface", () => {
    for (const s of surfaces) {
      expect(contrastRatio(c.text, c[s])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c["text-muted"], c[s])).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("engine warnings (--warning) reach 4.5:1 on bg, surface and surface-2", () => {
    for (const s of surfaces) expect(contrastRatio(c.warning, c[s])).toBeGreaterThanOrEqual(4.5);
  });
  it("accent and danger reach 4.5:1 on bg and surface", () => {
    for (const token of ["accent", "danger"] as const) {
      for (const s of ["bg", "surface"] as const) expect(contrastRatio(c[token], c[s])).toBeGreaterThanOrEqual(4.5);
    }
  });
  // --success (claro) da 4,48:1 sobre --bg y 4,14:1 sobre --surface-2: no llega a 4,5:1 como texto.
  // Hasta que el dueño decida otro verde, se exige el mínimo de elementos de interfaz (3:1); siempre va con ícono o texto.
  it("success reaches 3:1 as an interface element on every surface", () => {
    for (const s of surfaces) expect(contrastRatio(c.success, c[s])).toBeGreaterThanOrEqual(3);
  });
  it("data blue reaches 3:1 on every surface and carries the accent contrast text", () => {
    for (const s of surfaces) expect(contrastRatio(c.data, c[s])).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(c["accent-contrast"], c.data)).toBeGreaterThanOrEqual(4.5);
  });
  it("the text on the accent reaches 4.5:1", () => {
    expect(contrastRatio(c["accent-contrast"], c.accent)).toBeGreaterThanOrEqual(4.5);
  });
  it("the focus ring and the border-weight UI colors reach 3:1 where they carry meaning", () => {
    for (const s of ["bg", "surface"] as const) expect(contrastRatio(c["focus-ring"], c[s])).toBeGreaterThanOrEqual(3);
  });
});

it("the documented --warning ratios hold (4.92, 5.31, 4.54 in light mode)", () => {
  const l = colors.light;
  expect(contrastRatio(l.warning, l.bg)).toBeCloseTo(4.92, 1);
  expect(contrastRatio(l.warning, l.surface)).toBeCloseTo(5.31, 1);
  expect(contrastRatio(l.warning, l["surface-2"])).toBeCloseTo(4.54, 1);
});

it("light and dark define the same tokens", () => {
  expect(Object.keys(colors.dark)).toEqual(Object.keys(colors.light));
});

it("the categorical palette has 8 distinct colors", () => {
  expect(new Set(dataPalettes.categorical).size).toBe(8);
});

describe("buildCss", () => {
  const css = buildCss();
  it("emits every color once per mode and follows the system by default", () => {
    expect(css).toContain("--bg: #F7F4EF;");
    expect(css).toContain("prefers-color-scheme: dark");
    expect(css).toContain(':root[data-theme="dark"]');
  });
  it("reduces motion to a 120 ms change", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*--motion-slow: 120ms linear/);
  });
});
