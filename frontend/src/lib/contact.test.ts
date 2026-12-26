// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { hideEmail, showEmail } from "./contact";

it("the hidden address does not look like one and comes back whole", () => {
  const hidden = hideEmail("someone@example.com");
  expect(hidden).not.toMatch(/@|example|someone/);
  expect(atob(hidden)).not.toMatch(/someone|example|\.com/);
  expect(showEmail(hidden)).toBe("someone@example.com");
});
