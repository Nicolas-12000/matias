// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { AxeBuilder } from "@axe-core/playwright";
import { es } from "@matias/i18n";
import { expect, test } from "@playwright/test";

const PUBLIC_PAGES = ["/", "/about", "/guides", "/guides/double-progression", "/changelog"];
const APP_PAGES = ["/app", "/app/routines", "/app/progress", "/app/profile"];

test("every public page only says how to get in and asks not to be indexed (REQ-SITE-5)", async ({ page }) => {
  for (const path of PUBLIC_PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(es.site.reserved.title);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("main").getByRole("link", { name: es.account.signIn }).click();
  await expect(page).toHaveURL(/\/app\/sign-in$/);
});

test("the app asks for a session on a device that never had one", async ({ page }) => {
  for (const path of APP_PAGES) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/app\/sign-in$/);
  }
});

test("crawlers find nothing, and the policy and the terms stay", async ({ page, request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /\n");
  expect(robots).not.toContain("Allow: /");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
  for (const [path, title] of [["/privacy", es.privacy.title], ["/terms", es.terms.title]] as const) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  }
});
