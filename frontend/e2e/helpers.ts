// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, type Page } from "@playwright/test";
import { es } from "@matias/i18n";

/** Rutina de siete días entrenables con un ejercicio cada uno, lista para registrar hoy. */
export async function createRoutineWithBench(page: Page) {
  await page.goto("/app/routines");
  await page.getByText("6 días").click();
  await page.getByRole("button", { name: "Domingo" }).click();
  await page.getByRole("button", { name: "Crear rutina" }).click();
  // La rutina abre en el primer día por armar: sin elegir el de hoy, esto solo servía los lunes.
  const today = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][new Date().getDay()]!;
  await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${today}`) }).click();
  await page.getByRole("button", { name: "Agregar ejercicio" }).click();
  await page.getByRole("button", { name: /^Press de banca con barra/ }).click();
  await expect(page.getByText("Ya está en este día")).toBeVisible();
  await page.keyboard.press("Escape");
}

/** Sin historial la app pregunta primero con cuánto se va a trabajar; de ahí salen las aproximaciones. */
export async function chooseWork(page: Page, kg = "60") {
  await page.getByRole("button", { name: es.today.work.choose }).click();
  await page.getByRole("textbox", { name: /Peso/ }).fill(kg);
  await page.getByRole("dialog").getByRole("button", { name: es.today.work.save }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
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

/** Un entreno terminado hace una semana, para que hoy haya algo que superar. */
export const seedLastWeek = (page: Page, sets: Array<[number, number]>, daysAgo = 7) =>
  page.evaluate(
    ([list, days]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("matias-demo");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(["routineExercise", "routineDay", "workoutSession", "setEntry"], "readwrite");
          const plan = tx.objectStore("routineExercise").getAll();
          plan.onsuccess = () => {
            const [{ exerciseId, routineDayId }] = plan.result;
            const at = new Date(Date.now() - days * 86_400_000);
            const date = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
            const stamp = at.toISOString();
            const session = `${days}-days-ago`;
            const common = { clientUpdatedAt: stamp, updatedAt: null };
            tx.objectStore("workoutSession").put({ ...common, id: session, routineDayId, gymId: null, localDate: date, startedAt: stamp, finishedAt: stamp, status: "COMPLETED", incompleteReason: null });
            list.forEach(([weight, reps], i) => tx.objectStore("setEntry").put({
              ...common, id: `${session}-${i}`, naturalKey: `${session}-${i}`, sessionId: session, exerciseId, setNumber: i + 1, side: null, weight, unit: "KG", reps, durationSeconds: null, performedAt: stamp, isWarmup: false,
            }));
          };
          tx.oncomplete = () => { open.result.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [sets, daysAgo] as const,
  );
