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
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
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

test("with an open session the whole site shows (REQ-SITE-5)", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => new Promise<void>((done, fail) => {
    // Dexie guarda su versión 1 como 10.
    const request = indexedDB.open("matias-account", 10);
    request.onupgradeneeded = () => request.result.createObjectStore("account", { keyPath: "key" });
    request.onerror = () => fail(request.error);
    request.onsuccess = () => {
      const write = request.result.transaction("account", "readwrite");
      write.objectStore("account").put({ key: "current", userId: "0193f6c2-0000-7000-8000-000000000001", email: "ana@example.com", displayName: "Ana", role: "USER", refreshToken: "refresh" });
      write.oncomplete = () => { request.result.close(); done(); };
    };
  }));
  for (const path of PUBLIC_PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: es.site.reserved.title })).toHaveCount(0);
  }
  await page.goto("/#how");
  await expect(page.getByRole("main").getByRole("link", { name: es.site.nav.open }).first()).toHaveAttribute("href", "/app");
  await expect(page.getByRole("banner").getByRole("link", { name: es.site.nav.open })).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("link", { name: es.site.nav.about })).toBeVisible();
  await expect(page.locator("#how")).toBeInViewport();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
