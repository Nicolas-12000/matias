// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { es } from "@matias/i18n";
import { createRoutineWithBench, seedLastWeek } from "./helpers";

const t = es.share;

async function seedMonth(page: Page) {
  await createRoutineWithBench(page);
  await seedLastWeek(page, [[60, 10], [60, 9], [60, 8]], 26);
  await seedLastWeek(page, [[65, 10], [65, 9], [65, 9]], 12);
  await seedLastWeek(page, [[70, 10], [70, 9], [70, 9]], 3);
}

/** El texto del PDF va en hexadecimal, una línea por instrucción. */
const textOf = (pdf: Buffer) => [...pdf.toString("latin1").matchAll(/<([0-9a-f]+)> Tj/g)].map((m) => Buffer.from(m[1]!, "hex").toString("latin1")).join("\n");

const seedWeight = (page: Page) => page.evaluate(() => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open("matias-demo");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const tx = open.result.transaction("bodyWeightEntry", "readwrite");
    [80, 79.6, 79.1, 78.8, 78.1].forEach((weightKg, i) => {
      const localDate = new Date(Date.now() - (29 - i * 7) * 86_400_000).toISOString().slice(0, 10);
      tx.objectStore("bodyWeightEntry").put({ id: `weight-${i}`, naturalKey: localDate, localDate, weightKg, clientUpdatedAt: `${localDate}T12:00:00.000Z`, updatedAt: null });
    });
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
}));

async function download(page: Page, extension: string) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog").getByRole("link", { name: t.download }).click()]);
  expect(file.suggestedFilename()).toMatch(new RegExp(`^matias-.*\\.${extension}$`));
  const path = test.info().outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return readFile(path);
}

test("the routine leaves as an image or a PDF without any request to a server (REQ-SHARE-5, REQ-SHARE-8)", async ({ page }) => {
  await createRoutineWithBench(page);
  const outside: string[] = [];
  page.on("request", (request) => { if (/^https?:/.test(request.url()) && !request.url().startsWith("http://127.0.0.1")) outside.push(request.url()); });
  await page.getByRole("button", { name: t.routine.actionLabel }).click();
  await expect(page.getByRole("img", { name: t.routine.imageAlt })).toBeVisible();
  expect((await download(page, "png")).length).toBeGreaterThan(10_000);
  await page.getByRole("dialog").getByText(t.routine.pdf, { exact: true }).click();
  await expect(page.getByRole("img", { name: t.pdf.preview })).toBeVisible();
  const pdf = await download(page, "pdf");
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  const text = textOf(pdf);
  for (const said of [t.routine.columns.warmups, "8 al 40 %", t.routine.guide.title, t.routine.guide.items[4].title]) expect(text).toContain(said);
  expect(text).not.toContain(t.routine.columns.last);
  expect(outside).toEqual([]);
});

test("the report carries only the chosen parts, and never none (REQ-SHARE-6)", async ({ page }) => {
  await seedMonth(page);
  await seedWeight(page);
  await page.goto("/app/progress?range=6m");
  await page.getByRole("button", { name: t.report.action }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("img", { name: t.pdf.preview })).toBeVisible();
  const whole = textOf(await download(page, "pdf"));
  expect(whole).toContain("De 80 a ");
  expect(whole).toContain("Press de banca con barra");
  expect(whole).toContain("Su rutina actual");
  expect(whole).toContain(t.report.muscles.title);
  expect(whole).toContain("70 kg × 10, 9,");
  await dialog.getByRole("button", { name: t.report.parts.routine }).click();
  await dialog.getByRole("button", { name: t.report.parts.body }).click();
  await dialog.getByRole("button", { name: t.report.parts.strength }).click();
  await expect(dialog.getByRole("button", { name: t.report.parts.strength })).toHaveAttribute("aria-pressed", "true");
  expect(textOf(await download(page, "pdf"))).not.toContain("Su rutina actual");
});

test("Huellas start with the first workout, follow the filters of Progreso and are downloaded (REQ-SHARE-2)", async ({ page }) => {
  await createRoutineWithBench(page);
  await seedLastWeek(page, [[70, 10], [70, 9], [70, 9]], 3);
  await page.goto("/app/progress?range=6m&part=CHEST");
  await page.getByRole("button", { name: t.huellas.action }).click();
  await expect(page.getByRole("dialog").getByRole("img", { name: /Mi mejor serie, 70 kg × 10/ })).toBeVisible();
  await expect(page.getByText(/6 meses y pecho/)).toBeVisible();
  await page.keyboard.press("Escape");
  await seedLastWeek(page, [[60, 10], [60, 9], [60, 8]], 26);
  await seedLastWeek(page, [[65, 10], [65, 9], [65, 9]], 12);
  await page.reload();
  await page.getByRole("button", { name: t.huellas.action }).click();
  const options = page.getByRole("group", { name: t.huellas.pick }).getByRole("button");
  await page.getByRole("button", { name: t.huellas.names.STRENGTH, exact: true }).click();
  await expect(page.getByRole("img", { name: /más fuerte en pecho/ })).toBeVisible();
  await options.last().click();
  await expect(options.last()).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect((await download(page, "png")).length).toBeGreaterThan(10_000);
});
