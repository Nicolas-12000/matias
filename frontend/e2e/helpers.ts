// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, type Page } from "@playwright/test";

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** Rutina de siete días entrenables con un ejercicio cada uno, lista para registrar hoy. */
export async function createRoutineWithBench(page: Page) {
  await page.goto("/app/routines");
  for (const day of DAYS) await page.getByRole("button", { name: day }).click();
  await page.getByRole("button", { name: "Crear rutina" }).click();
  await page.getByRole("button", { name: "Agregar ejercicio" }).click();
  await page.getByRole("button", { name: /^Press de banca con barra/ }).click();
  await expect(page.getByText("Ya está en este día")).toBeVisible();
  await page.keyboard.press("Escape");
}

/** Cuenta filas de una tabla de IndexedDB: la prueba de «0 series duplicadas» mira la base, no la pantalla. */
export const count = (page: Page, table: string) =>
  page.evaluate(
    (name) =>
      new Promise<number>((resolve, reject) => {
        const open = indexedDB.open("matias-demo");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const request = open.result.transaction(name).objectStore(name).count();
          request.onsuccess = () => resolve(request.result);
        };
      }),
    table,
  );
