// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test, type Page } from "@playwright/test";
import { es } from "@matias/i18n";

const t = es.today.load;

async function routineWith(page: Page, exercise: string) {
  await page.goto("/app/routines");
  await page.getByText("6 días").click();
  await page.getByRole("button", { name: "Domingo" }).click();
  await page.getByRole("button", { name: "Crear rutina" }).click();
  const today = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][new Date().getDay()]!;
  await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${today}`) }).click();
  await page.getByRole("button", { name: "Agregar ejercicio" }).click();
  await page.getByRole("searchbox", { name: "Buscar ejercicio" }).fill(exercise);
  await page.getByRole("button", { name: new RegExp(`^${exercise}`) }).first().click();
  await expect(page.getByText("Ya está en este día").first()).toBeVisible();
  await page.goto("/app");
}
const weighIn = (page: Page, weightKg: number) => page.evaluate((kg) => new Promise<void>((resolve, reject) => {
  const open = indexedDB.open("matias-demo");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const localDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const tx = open.result.transaction("bodyWeightEntry", "readwrite");
    tx.objectStore("bodyWeightEntry").put({ id: "weight", naturalKey: localDate, localDate, weightKg: kg, clientUpdatedAt: `${localDate}T12:00:00.000Z`, updatedAt: null });
    tx.oncomplete = () => { open.result.close(); resolve(); };
    tx.onerror = () => reject(tx.error);
  };
}), weightKg);
const picture = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test.beforeEach(({ page }) => page.setViewportSize({ width: 360, height: 780 }));

test("pull-ups say to write only the added weight, and doubt a body weight (REQ-BODYLOAD, case A)", async ({ page }) => {
  await routineWith(page, "Dominadas");
  await expect(page.getByRole("button", { name: t.logBodyWeight })).toBeVisible();
  await picture(page, "dominadas-sin-pesaje");
  await weighIn(page, 80);
  await page.reload();
  await expect(page.getByText("Tu peso corporal (80 kg) lo sumamos nosotros")).toBeVisible();
  await expect(page.getByText(t.column.replace("{label}", t.added).replace("{unit}", "kg"), { exact: true })).toBeVisible();
  await expect(page.getByText(/buena técnica/)).toHaveCount(0);
  await picture(page, "dominadas");
  expect(await fits(page)).toBe(true);
});

test("push-ups never say that the app adds the body (case B)", async ({ page }) => {
  await routineWith(page, "Flexiones");
  await expect(page.getByText(t.help.ADDED_ONLY)).toBeVisible();
  await expect(page.getByText(/lo sumamos/)).toHaveCount(0);
  await picture(page, "flexiones");
  expect(await fits(page)).toBe(true);
});

test("assisted pull-ups ask for the help of the machine (case C)", async ({ page }) => {
  await routineWith(page, "Dominadas asistidas");
  await expect(page.getByText(t.help.ASSISTANCE)).toBeVisible();
  await expect(page.getByText("Ayuda (kg)", { exact: true })).toBeVisible();
  await picture(page, "dominadas-asistidas");
  expect(await fits(page)).toBe(true);
});
