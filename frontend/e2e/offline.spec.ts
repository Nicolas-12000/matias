// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";

test("after one visit to the app every app screen opens without a connection", async ({ page, context }) => {
  await page.goto("/app");
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await context.setOffline(true);
  for (const path of ["/app", "/app/routines", "/app/gym", "/app/progress?range=4w", "/app/profile", "/about"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/app");
  await page.getByRole("link", { name: "Rutinas" }).click();
  await expect(page).toHaveURL(/\/app\/routines/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
