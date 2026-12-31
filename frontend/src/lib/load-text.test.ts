// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { loadColumn, loadLabel, loadText, loadValue, looksLikeBodyWeight } from "./load-text";

describe("what is written down in each exercise (REQ-BODYLOAD)", () => {
  it.each(["BODY_PLUS_ADDED", "ADDED_ONLY"] as const)("%s speaks of added weight", (kind) => {
    expect([loadLabel(kind), loadColumn(kind, "KG"), loadColumn(kind, "LB")]).toEqual(["Lastre", "Lastre (kg)", "Lastre (lb)"]);
    expect([loadValue(kind, 0), loadValue(kind, 10), loadText(kind, 0, "KG"), loadText(kind, 10, "KG"), loadText(kind, 25, "LB")]).toEqual(["Sin lastre", "+10", "Sin lastre", "+10 kg", "+25 lb"]);
  });
  it("assistance keeps the plain number and names the help", () => {
    expect([loadLabel("ASSISTANCE"), loadColumn("ASSISTANCE", "KG"), loadValue("ASSISTANCE", 20), loadText("ASSISTANCE", 20, "KG"), loadText("ASSISTANCE", 0, "LB")]).toEqual(["Ayuda", "Ayuda (kg)", "20", "20 kg de ayuda", "0 lb de ayuda"]);
  });
  it("bars, dumbbells and machines read as always", () => {
    expect([loadLabel("NORMAL"), loadColumn("NORMAL", "KG"), loadValue("NORMAL", 0), loadText("NORMAL", 62.5, "KG")]).toEqual(["Peso", "kg", "0", "62,5 kg"]);
  });
  it("asks when the added weight looks like the body, in the same unit and only with a weigh-in", () => {
    expect(looksLikeBodyWeight("ADDED_ONLY", 56, "KG", 80)).toBe(true);
    expect(looksLikeBodyWeight("BODY_PLUS_ADDED", 55, "KG", 80)).toBe(false);
    expect(looksLikeBodyWeight("BODY_PLUS_ADDED", 100, "LB", 80)).toBe(false);
    expect(looksLikeBodyWeight("BODY_PLUS_ADDED", 124, "LB", 80)).toBe(true);
    expect(looksLikeBodyWeight("BODY_PLUS_ADDED", 80, "KG", null)).toBe(false);
    expect(looksLikeBodyWeight("ASSISTANCE", 80, "KG", 80)).toBe(false);
    expect(looksLikeBodyWeight("NORMAL", 80, "KG", 80)).toBe(false);
  });
});
