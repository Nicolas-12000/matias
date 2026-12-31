// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { count, createRoutineWithBench, seedLastWeek } from "./helpers";

test("creating the routine twice quickly makes one routine with seven days (category B)", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByText("4 días").click();
  const weight = page.getByLabel(/^Tu peso corporal/);
  await weight.fill("7");
  await page.getByRole("button", { name: "Crear rutina" }).click();
  await expect(page.getByText("Escribe un peso entre 20 y 400")).toBeVisible();
  await weight.fill("78,4");
  await page.getByRole("button", { name: "Crear rutina" }).dblclick();
  await expect(page.getByRole("button", { name: "Agregar ejercicio" })).toBeVisible();
  expect(await count(page, "routine")).toBe(1);
  expect(await count(page, "routineDay")).toBe(7);
  expect(await count(page, "bodyWeightEntry")).toBe(1);
});

test("without an account, a common routine is ready to train in one tap (REQ-ROUTINE-16)", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByRole("button", { name: /^Upper \/ Lower/ }).dblclick();
  // En el celular solo se ve un día a la vez: se mira lo guardado y no un ejercicio de un día fijo.
  await expect(page.getByRole("button", { name: "Crear rutina" })).toBeHidden();
  expect(await count(page, "routine")).toBe(1);
  expect(await count(page, "routineExercise")).toBe(25);
  await expect(page.getByLabel("Nombre de la rutina")).toHaveValue("Upper / Lower");
});

test("gym plates can be toggled and survive a reload", async ({ page }) => {
  await page.goto("/app/gym");
  const plate = () => page.getByRole("region", { name: "Discos" }).getByRole("button", { name: "25", exact: true });
  await plate().click();
  await expect(plate()).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(plate()).toHaveAttribute("aria-pressed", "true");
});

test("gyms stay in one card: change, rename, remove, and the bars marked are the ones an exercise offers", async ({ page }) => {
  await createRoutineWithBench(page);
  await page.goto("/app/gym");
  const add = async (name: string) => {
    await page.getByRole("button", { name: "Otro gimnasio" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nombre del gimnasio").fill(name);
    await dialog.getByRole("button", { name: "Crear gimnasio" }).dblclick();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel("Nombre del gimnasio")).toHaveValue(name);
  };
  for (const name of ["Hotel", "Casa", "Sede norte", "Sede sur", "Playa", "Finca", "Oficina"]) await add(name);
  await page.getByRole("button", { name: "Otro gimnasio" }).click();
  await page.getByRole("dialog").getByLabel("Nombre del gimnasio").fill("hotel");
  await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("Ya tienes un gimnasio con ese nombre.");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Eliminar gimnasio" }).click();
  await page.getByRole("button", { name: "Sí, eliminar" }).click();
  await expect(page.getByLabel("Nombre del gimnasio")).toHaveValue("Mi gimnasio");
  await add("Bodega");
  await page.getByRole("button", { name: "Cambiar de gimnasio" }).click();
  await page.getByLabel("Buscar gimnasio").fill("mi g");
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("dialog").getByRole("button", { name: "Mi gimnasio" }).click();

  const bars = page.getByRole("region", { name: "Barras" });
  await bars.getByRole("button", { name: "Barra Z · 10 kg" }).click();
  await expect(bars.getByRole("group", { name: /Cuál usas más/ }).getByRole("button", { name: "20 kg" })).toHaveAttribute("aria-pressed", "true");
  await page.goto("/app");
  await page.getByRole("button", { name: "Barra de 20 kg" }).click();
  const offered = page.getByRole("dialog");
  await expect(offered.getByRole("button", { name: "Barra Z · 10 kg" })).toBeVisible();
  await expect(offered.getByRole("button", { name: "15 kg" })).toHaveCount(0);
});

test("the contact address is not in the page until someone asks to copy it", async ({ page, request }) => {
  expect(await (await request.get("/privacy")).text()).not.toContain("hello@");
  await page.goto("/privacy#contact");
  // Sin permiso de portapapeles se muestra para copiarlo a mano; copiar de verdad se prueba en public-site.spec.ts.
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("denied")); });
  await page.getByRole("button", { name: "Copiar correo" }).click();
  await expect(page.getByText("hello@matias.test")).toBeVisible();
});

test("a short number can be typed, and a number out of range goes back to the nearest allowed one", async ({ page }) => {
  await page.goto("/");
  const reps = page.getByRole("spinbutton").first();
  await reps.fill("11");
  await reps.press("Enter");
  await expect(reps).toHaveValue("11");
  await reps.fill("999");
  await reps.press("Enter");
  const top = await reps.getAttribute("aria-valuemax");
  await expect(reps).toHaveValue(top!);
  await reps.fill("");
  await reps.press("Enter");
  await expect(reps).toHaveValue(top!);
  await reps.press("ArrowDown");
  await expect(reps).toHaveValue(String(Number(top) - 1));
});

test("the split selector follows how many days are chosen, whichever they are", async ({ page }) => {
  await page.goto("/app/routines");
  await page.getByText("5 días").click();
  await page.getByRole("button", { name: "Miércoles" }).click();
  await expect(page.getByRole("radio", { name: "4 días" })).toBeChecked();
  await page.getByRole("button", { name: "Jueves" }).click();
  await expect(page.getByRole("radio", { name: "5 días" })).toBeChecked();
  await expect(page.getByText("5 de entreno, 2 de descanso")).toBeVisible();
});

test("an own exercise is created once, joins a day, and an empty day can copy another (category B)", async ({ page }) => {
  await createRoutineWithBench(page);
  await page.getByRole("link", { name: "Ejercicios", exact: true }).click();
  const before = await count(page, "exercise");
  await page.getByRole("button", { name: "Crear ejercicio" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre").fill("Remo con apoyo");
  await dialog.getByRole("button", { name: "Máquina" }).click();
  // Pierna tiene varios músculos: sin decir cuál no se puede crear.
  await dialog.getByRole("button", { name: "Pierna" }).click();
  await expect(dialog.getByRole("button", { name: "Crear ejercicio" })).toBeDisabled();
  await dialog.getByRole("button", { name: "Espalda" }).click();
  // Las series y las aproximaciones se deciden aquí, para los días que se elijan.
  await expect(dialog.getByText("Elige al menos un día")).toBeVisible();
  const day = dialog.getByRole("group", { name: "Días en los que lo haces" }).getByRole("button").first();
  await day.click();
  await dialog.getByRole("button", { name: "Más series" }).click();
  await dialog.getByRole("group", { name: "Series de aproximación" }).getByText("0", { exact: true }).click();
  await dialog.getByRole("textbox", { name: "Clave de ejecución (opcional)" }).fill("Codos a 45 grados");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Crear ejercicio" }).dblclick();
  await expect(dialog.getByRole("button", { name: /, 4 × 8–12/ })).toContainText("sin aproximaciones");
  expect(await count(page, "exercise")).toBe(before + 1);
  expect(await count(page, "routineExercise")).toBe(2);
  await day.click();
  await expect(dialog.getByText("Elige un día y aquí")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Remo con apoyo/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.goto("/app/routines");
  const copies = page.getByRole("button", { name: /, 1 ejercicio$/ });
  const other = new Date().getDay() === 1 ? "Martes" : "Lunes";
  await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${other}`) }).click();
  await copies.last().dblclick();
  await expect(page.getByRole("button", { name: /^Ajustar Press de banca/ })).toBeVisible();
  expect(await count(page, "routineExercise")).toBe(2);
});

test("a catalog exercise shows its plan, and editing it makes one own version in its place", async ({ page }) => {
  await createRoutineWithBench(page);
  await page.goto("/app/exercises");
  const before = await count(page, "exercise");
  await page.getByRole("button", { name: /^Press de banca con barra/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Más mínimo (reps)" }).click();
  await expect(dialog.getByRole("button", { name: /, 3 × 9–12/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Editar para mí" }).click();
  await expect(dialog.getByText("que solo ves tú")).toBeVisible();
  await dialog.getByLabel("Nombre").fill("Mi banca");
  // Lo mismo que al crear: días, aproximaciones, series y descanso (REQ-WARM-3).
  await expect(dialog.getByRole("group", { name: "Días en los que lo haces" }).locator("[aria-pressed=true]")).toHaveCount(1);
  await dialog.getByRole("group", { name: "Series de aproximación" }).getByText("0", { exact: true }).click();
  await dialog.getByRole("button", { name: "Más series" }).click();
  // El tiempo está a la vista en automático, y tocarlo ya es elegirlo (REQ-REST-2).
  await expect(dialog.getByRole("spinbutton", { name: /^Descanso/ })).toHaveValue("120");
  await dialog.getByRole("button", { name: /^Más descanso/ }).click();
  await expect(dialog.getByText("la app cuenta 2:15 min")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Guardar" }).dblclick();
  await expect(dialog.getByRole("heading", { name: "Mi banca" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: /, 4 × 9–12/ })).toContainText("sin aproximaciones");
  await expect(dialog.getByText("la app cuenta 2:15 min")).toBeVisible();
  expect(await count(page, "exercise")).toBe(before + 1);
  expect(await count(page, "routineExercise")).toBe(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Press de banca con barra/ })).toBeVisible();
});

test("a deload week shows its sets in the routine and leaves the plan untouched", async ({ page }) => {
  await createRoutineWithBench(page);
  await seedLastWeek(page, [[60, 10], [60, 9], [60, 8]]);
  await page.goto("/app/profile");
  const row = page.getByRole("button", { name: /^Semana de descarga/ });
  await row.click();
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(row).toContainText("Del ");
  await page.goto("/app/routines");
  const bench = page.getByRole("button", { name: /^Ajustar Press de banca con barra/ });
  await expect(bench).toContainText("2 × 8");
  await expect(bench).toContainText("Lo normal es 3 × 8–12");
  await page.goto("/app/profile");
  await row.click();
  await page.getByRole("dialog").getByRole("button", { name: "Terminar la descarga" }).click();
  await expect(row).toContainText("Sin programar");
  await page.goto("/app/routines");
  await expect(bench).toContainText("3 × 8–12");
  await expect(bench).not.toContainText("Normal");
});
