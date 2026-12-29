// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors } from "@matias/design-tokens";
import { expect, test } from "vitest";
import { lookOf } from "./huella-image";

test("cada huella cambia de color con el tema, y la primera va con él", () => {
  expect(lookOf("PRINT", "dark").bg).toBe(colors.dark.bg);
  expect(lookOf("PRINT", "light").bg).toBe(colors.light.bg);
  expect(lookOf("WORKOUT", "dark").bg).toBe(colors.light.bg);
  expect(lookOf("WORKOUT", "light").bg).toBe(colors.dark.bg);
});
