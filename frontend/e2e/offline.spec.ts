// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { createRoutineWithBench } from "./helpers";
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

test("a broken screen stays calm, gives a code and a way out (REQ-ERROR)", async ({ page }) => {
  await page.addInitScript(() => { if (sessionStorage.getItem("broken") !== "no") IDBFactory.prototype.open = () => { throw new DOMException("blocked", "SecurityError"); }; });
  await page.goto("/app/progress");
  const alert = page.getByRole("alert").filter({ hasText: es.crash.title });
  await expect(alert).toContainText(/MAT-[0-9A-HJKMNP-TV-Z]{6}/);
  await expect(alert).not.toContainText("SecurityError");
  await page.evaluate(() => sessionStorage.setItem("broken", "no"));
  await alert.getByRole("link", { name: es.crash.home }).click();
  await expect(page.getByRole("link", { name: "Hoy" })).toBeVisible();
  await expect(page.getByText(es.crash.title)).toHaveCount(0);
});

test("no screen scrolls sideways on a tablet, in portrait or landscape", async ({ page }) => {
  test.slow(); // 35 cargas completas: con la suite en paralelo rozaba los 30 s.
  await createRoutineWithBench(page);
  for (const [width, height] of [[600, 960], [744, 1133], [820, 1180], [1024, 1366], [1180, 820]] as const) {
    await page.setViewportSize({ width, height });
    for (const path of ["/app", "/app/routines", "/app/progress", "/app/profile", "/app/exercises", "/app/gym", "/"]) {
      await page.goto(path);
      await expect(page.locator("h1").first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});
