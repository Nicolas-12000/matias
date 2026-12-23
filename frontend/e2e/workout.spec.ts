// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { count, createRoutineWithBench, seedLastWeek } from "./helpers";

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

test("a record is announced once, does not move the next button and shows in the summary", async ({ page }) => {
  await seedLastWeek(page, [[60, 12], [60, 12], [60, 12]]);
  await page.reload();
  const thumb = page.getByRole("button", { name: /^Guardar serie \d ·/ });
  await expect(thumb).toHaveText("Guardar serie 1 · 65 kg × 8");
  // La primera serie cambia la pantalla (se pliegan las aproximaciones), así que el récord se mide en la segunda.
  await thumb.click();
  await expect(thumb).toHaveText(/^Guardar serie 2/);
  await expect(page.getByText(/^Récord en/)).toHaveCount(0);
  const before = await thumb.boundingBox();
  await page.getByRole("button", { name: "Corregir serie 2: 8" }).click();
  await page.getByRole("textbox", { name: /reps/ }).fill("12");
  await page.getByRole("dialog").getByRole("button", { name: /Guardar serie 2/ }).click();
  const note = page.getByRole("status").filter({ hasText: "Récord en press de banca con barra" });
  await expect(note).toContainText("65 kg × 12");
  await expect(note).toContainText("Antes: 60 kg × 12");
  await expect(thumb).toHaveText(/^Guardar serie 3/);
  expect((await thumb.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  await page.waitForTimeout(700);
  await thumb.click();
  await page.getByRole("button", { name: "Terminar entreno" }).click();
  await expect(page.getByRole("heading", { name: /Entreno guardado/ })).toBeVisible();
  await expect(page.getByText("Récord en press de banca con barra")).toBeVisible();
  // Al volver sigue ahí, pero ya no se vuelve a animar.
  await page.reload();
  await expect(page.getByText("Récord en press de banca con barra")).toBeVisible();
  await expect(page.locator(".fresh")).toHaveCount(0);
});

test("the summary says which weight goes up and from where", async ({ page }) => {
  await seedLastWeek(page, [[60, 12], [60, 12], [60, 12]]);
  await page.reload();
  for (const n of [1, 2, 3]) {
    await page.getByRole("button", { name: `Corregir serie ${n}: 8` }).click();
    await page.getByRole("textbox", { name: /reps/ }).fill("12");
    await page.getByRole("dialog").getByRole("button", { name: /Guardar serie/ }).click();
    await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(n));
  }
  await page.getByRole("button", { name: "Terminar entreno" }).click();
  const row = page.getByRole("row").filter({ hasText: "Press de banca con barra" }).filter({ hasText: "antes 65 kg" });
  await expect(row).toContainText("70 kg × 8");
  await expect(row).toContainText("65 kg × 12, 12, 12");
});

test("Matías stays still for people who prefer less motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/app/progress");
  await expect(page.locator(".pose")).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.effect?.getTiming().duration as number > 120).length)).toBe(0);
});

for (const path of ["/", "/about", "/privacy", "/terms", "/guides", "/guides/double-progression", "/guides/relative-strength", "/app", "/app/routines", "/app/gym", "/app/progress", "/app/profile", "/not-a-page"]) {
  test(`no accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
}

test("an open workout shows what is left, also from the notices", async ({ page }) => {
  await (await saveFirstSetWith60(page)).click();
  await page.getByRole("button", { name: /^1 de \d/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /Press de banca/ })).toContainText("1/");
  await page.keyboard.press("Escape");
  await page.goto("/app/progress");
  await page.getByRole("navigation").getByRole("button", { name: /^Avisos/ }).click();
  // axe no debe medir el contraste a mitad del fundido de la hoja.
  await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("dialog").getByRole("link", { name: /Tienes un entreno abierto/ }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  // Abrirlo lo dejó leído; eliminarlo lo quita sin tocar el entreno (REQ-NOTICE-3).
  await page.getByRole("navigation").getByRole("button", { name: /^Avisos/ }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Leídos" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar aviso: Tienes un entreno abierto" }).click();
  await expect(page.getByRole("dialog").getByText("Tienes un entreno abierto")).toHaveCount(0);
  expect(await count(page, "setEntry")).toBe(1);
});

test("the warm-ups fold after the first set and can still be corrected", async ({ page }) => {
  await expect(page.getByText("aquí salen tus aproximaciones")).toBeVisible();
  await seedLastWeek(page, [[60, 12], [60, 12], [60, 12]]);
  await page.reload();
  const first = page.getByRole("checkbox", { name: /^Aproximación de/ }).first();
  // Al marcarla cambia de nombre: no se puede volver a buscar por el de antes.
  await first.click();
  await page.getByRole("button", { name: /^Guardar serie 1 ·/ }).click();
  const line = page.getByText(/^1 de \d hechas$/);
  await expect(line).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /^Quitar aproximación/ })).toBeHidden();
  await line.click();
  // El bloqueo de 600 ms contra el doble toque sigue activo tras guardar.
  await page.waitForTimeout(700);
  await page.getByRole("checkbox", { name: /^Quitar aproximación/ }).click();
  await expect(page.getByText(/^0 de \d hechas$/)).toBeVisible();
});
