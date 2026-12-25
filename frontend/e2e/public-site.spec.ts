// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { es } from "@matias/i18n";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

test("the terms say their version, never that they are a draft, and copy the address where they invite to write (REQ-CONSENT-6)", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByText(es.terms.version)).toBeVisible();
  await expect(page.getByText(/borrador/i)).toHaveCount(0);
  expect(await (await page.request.get("/terms")).text()).not.toContain("hello@matias.test");
  await page.getByRole("button", { name: es.privacy.copyEmail }).click();
  await expect(page.getByText(es.privacy.emailCopied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("hello@matias.test");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("searching the author leads to their work and a way to write to them (REQ-SITE-7)", async ({ page }) => {
  await page.goto("/about");
  await expect(page).toHaveTitle(new RegExp(es.about.author));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(es.about.author);
  const data = await page.locator('script[type="application/ld+json"]').textContent();
  expect(data).toContain('"ProfilePage"');
  expect(data).toContain('"Person"');
  // El correo no viaja escrito: solo aparece al pedirlo (REQ-CONSENT-6).
  expect(await (await page.request.get("/about")).text()).not.toContain("hello@matias.test");
  await page.getByRole("button", { name: es.privacy.copyEmail }).click();
  await expect(page.getByText(es.privacy.emailCopied)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("hello@matias.test");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto("/");
  await expect(page).toHaveTitle(new RegExp(es.site.title));
});
