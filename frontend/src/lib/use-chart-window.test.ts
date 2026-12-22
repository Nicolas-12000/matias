// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { moveWindow } from "./use-chart-window";

const bounds = { from: "2026-01-01", to: "2026-12-22" };
const at = { from: "2026-06-01", to: "2026-08-01" };

it("moving keeps the size and stops at the ends of the history", () => {
  expect(moveWindow(at, { from: 7, to: 7 }, bounds)).toEqual({ from: "2026-06-08", to: "2026-08-08" });
  expect(moveWindow(at, { from: -999, to: -999 }, bounds)).toEqual({ from: "2026-01-01", to: "2026-03-03" });
  expect(moveWindow(at, { from: 999, to: 999 }, bounds).to).toBe("2026-12-22");
});

it("each edge stretches on its own and never closes the window", () => {
  expect(moveWindow(at, { from: -31 }, bounds)).toEqual({ from: "2026-05-01", to: "2026-08-01" });
  expect(moveWindow(at, { from: 999 }, bounds)).toEqual({ from: "2026-07-18", to: "2026-08-01" });
  expect(moveWindow(at, { to: -999 }, bounds)).toEqual({ from: "2026-06-01", to: "2026-06-15" });
});
