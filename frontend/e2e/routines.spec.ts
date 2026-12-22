// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import { count } from "./helpers";

test("creating the routine twice quickly makes one routine with seven days (category B)", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByRole("button", { name: "Lunes" }).click();
  await page.getByRole("button", { name: "Crear rutina" }).dblclick();
  await expect(page.getByRole("button", { name: "Agregar ejercicio" })).toBeVisible();
  expect(await count(page, "routine")).toBe(1);
  expect(await count(page, "routineDay")).toBe(7);
});

test("gym plates can be toggled and survive a reload", async ({ page }) => {
  await page.goto("/app/gym");
  const plate = () => page.getByRole("region", { name: "Discos" }).getByRole("button", { name: "25", exact: true });
  await plate().click();
  await expect(plate()).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(plate()).toHaveAttribute("aria-pressed", "true");
});
