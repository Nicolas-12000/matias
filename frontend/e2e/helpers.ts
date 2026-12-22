// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, type Page } from "@playwright/test";

/** Rutina de siete días entrenables con un ejercicio cada uno, lista para registrar hoy. */
export async function createRoutineWithBench(page: Page) {
  await page.goto("/app/routines");
  await page.getByText("6 días").click();
  await page.getByRole("button", { name: "Domingo" }).click();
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
          // Una conexión abierta bloquearía el borrado de la base.
          request.onsuccess = () => { open.result.close(); resolve(request.result); };
        };
      }),
    table,
  );
