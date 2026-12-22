// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { count, createRoutineWithBench } from "./helpers";

test.beforeEach(async ({ page }) => {
  await createRoutineWithBench(page);
  await page.goto("/app");
});

async function saveFirstSetWith60(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: "Elegir peso de la serie 1" }).click();
  await page.getByRole("textbox", { name: /Peso/ }).fill("60");
  return page.getByRole("dialog").getByRole("button", { name: /Guardar serie 1/ });
}

test("a double tap on «save set» leaves one set and one session (category A)", async ({ page }) => {
  const save = await saveFirstSetWith60(page);
  await save.dblclick();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(await count(page, "setEntry")).toBe(1);
  expect(await count(page, "workoutSession")).toBe(1);
});

test("a double tap on the thumb button saves one set, not two", async ({ page }) => {
  await (await saveFirstSetWith60(page)).click();
  const next = page.getByRole("button", { name: /^Guardar serie 2 ·/ });
  await next.dblclick();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(await count(page, "setEntry")).toBe(2);
});

test("a saved set survives a reload and going offline", async ({ page, context }) => {
  await (await saveFirstSetWith60(page)).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  await context.setOffline(true);
  await page.getByRole("button", { name: /^Guardar serie 2 ·/ }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  expect(await count(page, "setEntry")).toBe(2);
});

test("an exercise keeps its own bar, and the gym keeps the usual one", async ({ page }) => {
  await page.getByRole("button", { name: "Barra: 20 kg" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Barra Z · 10 kg" }).dblclick();
  await expect(page.getByRole("button", { name: "Barra: Barra Z · 10 kg" })).toBeVisible();
  expect(await count(page, "exerciseSettings")).toBe(1);
  await page.goto("/app/gym");
  await expect(page.getByRole("button", { name: "20 kg", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("buttons answer to the cursor", async ({ page, hasTouch }) => {
  test.skip(hasTouch, "a phone has no cursor");
  const button = page.getByRole("button", { name: "Barra: 20 kg" });
  const veil = () => button.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(await veil()).toBe("none");
  await button.hover();
  await expect.poll(veil).not.toBe("none");
  expect(await button.evaluate((el) => getComputedStyle(el).cursor)).toBe("pointer");
});

for (const path of ["/", "/about", "/guides", "/guides/double-progression", "/guides/relative-strength", "/app", "/app/routines", "/app/gym", "/app/progress", "/app/profile"]) {
  test(`no accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
