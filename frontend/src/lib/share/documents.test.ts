// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { weeksCovered } from "./documents";

it("the weekly average counts the first day and the last one (REQ-SHARE-6)", () => {
  expect(weeksCovered("2026-12-31", "2026-12-31")).toBe(1);
  expect(weeksCovered("2026-12-21", "2026-12-27")).toBe(1);
  expect(weeksCovered("2026-12-21", "2026-12-28")).toBe(2);
  expect(weeksCovered("2026-12-04", "2026-12-31")).toBe(4);
});
