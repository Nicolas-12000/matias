// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it } from "vitest";
import { formatNumber, parseNumber } from "./numbers";

describe("numbers", () => {
  it("writes the local decimal comma and no grouping", () => {
    expect([formatNumber(82.5), formatNumber(1000), formatNumber(1.25)]).toEqual(["82,5", "1000", "1,25"]);
  });
  it("reads comma or dot and refuses anything else", () => {
    expect([parseNumber("82,5"), parseNumber(" 60.25 "), parseNumber("0")]).toEqual([82.5, 60.25, 0]);
    expect(["", "-5", "1e3", "abc", "1,2,3"].map(parseNumber)).toEqual([null, null, null, null, null]);
  });
});
