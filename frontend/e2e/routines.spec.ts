// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import { count } from "./helpers";

test("creating the routine twice quickly makes one routine with seven days (category B)", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByText("4 días").click();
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

test("a short number can be typed, and a number out of range goes back to the nearest allowed one", async ({ page }) => {
  await page.goto("/");
  const reps = page.getByRole("spinbutton").first();
  await reps.fill("11");
  await reps.press("Enter");
  await expect(reps).toHaveValue("11");
  await reps.fill("999");
  await reps.press("Enter");
  const top = await reps.getAttribute("aria-valuemax");
  await expect(reps).toHaveValue(top!);
  await reps.fill("");
  await reps.press("Enter");
  await expect(reps).toHaveValue(top!);
  await reps.press("ArrowDown");
  await expect(reps).toHaveValue(String(Number(top) - 1));
});

test("the split selector follows how many days are chosen, whichever they are", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByText("5 días").click();
  await page.getByRole("button", { name: "Miércoles" }).click();
  await expect(page.getByRole("radio", { name: "4 días" })).toBeChecked();
  await page.getByRole("button", { name: "Jueves" }).click();
  await expect(page.getByRole("radio", { name: "5 días" })).toBeChecked();
  await expect(page.getByText("5 de entreno, 2 de descanso")).toBeVisible();
});
