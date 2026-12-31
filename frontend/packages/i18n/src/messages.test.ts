// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { es } from "./es";
import { progress } from "./insights";
import { alertMessage, interpolate, motivationMessage } from "./messages";

describe("alert messages", () => {
  it("every alert code has at least two non-empty variants", () => {
    for (const [code, variants] of Object.entries(es.alerts)) {
      expect(variants.length, code).toBeGreaterThanOrEqual(2);
      for (const text of variants) expect(text.trim(), code).not.toBe("");
    }
  });

  it("variant picks wrap around so any seed is valid", () => {
    const count = es.alerts.STALL.length;
    expect(alertMessage("STALL", {}, 0)).toBe(alertMessage("STALL", {}, count));
    expect(alertMessage("STALL", {}, -1)).toBe(alertMessage("STALL", {}, count - 1));
  });

  it("fills placeholders and never leaves one open", () => {
    expect(interpolate("Llevas {weeks} semanas", { weeks: 4 })).toBe("Llevas 4 semanas");
    expect(motivationMessage("STREAK", { weeks: 6 }, 0)).not.toMatch(/[{}]/);
  });

  it("keeps an unknown placeholder visible instead of printing undefined", () => {
    expect(interpolate("Hola {name}", {})).toBe("Hola {name}");
  });
});

describe("body weight pace messages (REQ-WEIGH-8)", () => {
  it("none has a colon, speaks of failure or prescribes food amounts", () => {
    const { BULK, CUT, MAINTAIN, insufficient, projection, rate } = progress.body.phasePace;
    const all = [insufficient, projection, rate, ...[BULK, CUT, MAINTAIN].flatMap((phase) => Object.values(phase)), ...es.alerts.FAST_LOSS_WITH_STRENGTH_DROP.slice(0, 1)];
    expect(all.length).toBeGreaterThan(12);
    for (const text of all) expect(text).not.toMatch(/:|\bmal\b|fallaste|calor|macro|gramos|dieta/i);
  });
});

/** Todos los textos, con su ruta. Los legales tienen su propia puntuación. */
const texts = (value: unknown, path: string): Array<[string, string]> =>
  typeof value === "string" ? [[path, value]] : Object.entries(value as object).flatMap(([key, inner]) => texts(inner, `${path}.${key}`));

it("the texts are joined with words, not with colons or semicolons", () => {
  expect(texts(es, "es").filter(([path, text]) => !/^es\.(privacy|terms)\./.test(path) && /;|:(\s|$)/.test(text))).toEqual([]);
});
