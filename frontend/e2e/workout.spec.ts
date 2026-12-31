// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { es } from "@matias/i18n";
import { chooseWork, count, createRoutineWithBench, seedLastWeek } from "./helpers";

test.beforeEach(async ({ page }) => {
  await createRoutineWithBench(page);
  await page.goto("/app");
});

async function saveFirstSetWith60(page: import("@playwright/test").Page) {
  await chooseWork(page);
  return page.getByRole("button", { name: "Guardar serie 1", exact: true });
}

test("a double tap on «save set» leaves one set and one session (category A)", async ({ page }) => {
  const save = await saveFirstSetWith60(page);
  await save.dblclick();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
  expect(await count(page, "setEntry")).toBe(1);
  expect(await count(page, "workoutSession")).toBe(1);
});

test("without an account, starting a workout asks once to keep the data (REQ-SIGNIN-4)", async ({ page }) => {
  await page.evaluate(() => {
    document.body.dataset.asked = "0";
    navigator.storage.persist = () => { document.body.dataset.asked = String(Number(document.body.dataset.asked) + 1); return Promise.reject(new Error("denied")); };
  });
  await (await saveFirstSetWith60(page)).click();
  await page.getByRole("button", { name: /^Guardar serie 2 ·/ }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
  await expect(page.locator("body")).toHaveAttribute("data-asked", "1");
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
  // Las aproximaciones son opcionales: se puede ir directo a la serie 1 (REQ-WARM-5).
  await page.getByRole("button", { name: "Guardar serie 1", exact: true }).click();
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

test("each exercise asks for its warm-ups first and then for its working sets", async ({ page }) => {
  await seedLastWeek(page, [[60, 12], [60, 12], [60, 12]]);
  await page.reload();
  const thumb = page.getByRole("button", { name: /^Guardar (aproximación|serie) \d ·/ });
  await expect(thumb).toBeVisible();
  const total = await page.getByRole("button", { name: /^Guardar aproximación \d$/ }).count();
  expect(total).toBeGreaterThan(1);
  for (let n = 1; n <= total; n += 1) {
    await expect(thumb).toHaveText(new RegExp(`^Guardar aproximación ${n} ·`));
    await thumb.dblclick();
    // El descanso se cuenta solo después de la última (REQ-REST-2).
    await expect(page.getByRole("progressbar")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveCount(n === total ? 1 : 0);
  }
  await expect(thumb).toHaveText("Guardar serie 1 · 65 kg × 8");
  expect(await count(page, "setEntry")).toBe(3 + total);
});

test("the warm-ups are edited in the routine, not in the middle of the workout (REQ-WARM-3)", async ({ page }) => {
  await seedLastWeek(page, [[60, 12], [60, 12], [60, 12]]);
  await page.reload();
  const warmups = page.getByRole("button", { name: /^Guardar aproximación \d$/ });
  await expect(warmups.nth(1)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Editar/ })).toHaveCount(0);
  await page.goto("/app/routines");
  const today = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"][new Date().getDay()]!;
  await page.getByRole("navigation").getByRole("button", { name: new RegExp(`^${today}`) }).click();
  await page.getByRole("button", { name: /Press de banca con barra/ }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("group", { name: "Series de aproximación" }).getByText("1", { exact: true }).click();
  // 75 % de 65 son 48,75: el más cercano que se arma es 50, y por encima del 75 % son 3 repeticiones.
  await expect(dialog.getByText("Te salen: 50 kg × 3")).toBeVisible();
  await expect(dialog).toHaveCSS("opacity", "1");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto("/app");
  await expect(warmups).toHaveCount(1);
});

test("«Hoy» follows the calendar, and a day chosen by hand lasts until the app is opened again (REQ-SESSION-7)", async ({ page }) => {
  // Domingo descansa; de lunes a martes se entrena.
  await page.clock.install({ time: new Date("2026-12-21T20:00:00-05:00") });
  await page.reload();
  const day = (name: string) => page.getByRole("heading", { level: 1, name: new RegExp(`^${name}`) });
  await expect(day("Lunes")).toBeVisible();
  // La app queda abierta toda la noche, sin recargar.
  await page.clock.fastForward("10:00:00");
  await expect(day("Martes")).toBeVisible();
  await page.getByRole("button", { name: /^Jueves, entreno/ }).click();
  await expect(day("Jueves")).toBeVisible();
  const nav = page.getByRole("navigation").first();
  await nav.getByRole("link", { name: "Rutinas" }).click();
  await nav.getByRole("link", { name: "Hoy" }).click();
  await expect(day("Jueves")).toBeVisible();
  await page.reload();
  await expect(day("Martes")).toBeVisible();
});

test("the end of the rest is notified only when the person is somewhere else (REQ-REST-5)", async ({ page }) => {
  await page.addInitScript(() => {
    const shown: string[] = [];
    let permission = "default";
    const handed: Array<number | null> = [];
    Object.assign(window, { shown, handed, away: false });
    Object.defineProperty(document, "hidden", { get: () => (window as unknown as { away: boolean }).away });
    Object.defineProperty(Notification, "permission", { get: () => permission });
    Notification.requestPermission = async () => (permission = "granted") as NotificationPermission;
    ServiceWorkerContainer.prototype.getRegistration = async () => ({ showNotification: async (title: string) => void shown.push(title), getNotifications: async () => [], active: { postMessage: (m: { until: number | null }) => void handed.push(m.until) } }) as unknown as ServiceWorkerRegistration;
  });
  await page.clock.install();
  await page.reload();
  await chooseWork(page);
  const shown = () => page.evaluate(() => (window as unknown as { shown: string[] }).shown);
  await page.getByRole("button", { name: "Guardar serie 1", exact: true }).click();
  await page.getByRole("button", { name: es.today.rest.notify }).click();
  await expect(page.getByRole("button", { name: es.today.rest.notify })).toHaveCount(0);
  await page.clock.fastForward(121_000);
  await expect(page.getByText("Descanso cumplido")).toBeVisible();
  expect(await shown()).toEqual([]);
  await page.getByRole("button", { name: /^Guardar serie \d ·/ }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  // Al salir, la espera pasa al service worker: la página puede quedar pausada. Al volver se cancela.
  const move = (away: boolean) => page.evaluate((to) => { Object.assign(window, { away: to }); document.dispatchEvent(new Event("visibilitychange")); return Date.now(); }, away);
  const handed = () => page.evaluate(() => (window as unknown as { handed: Array<number | null> }).handed.at(-1));
  const left = await move(true);
  await expect.poll(async () => Math.round(((await handed()) ?? 0) - left) > 100_000).toBe(true);
  await move(false);
  await expect.poll(handed).toBeNull();
  await move(true);
  await page.clock.fastForward(121_000);
  await expect.poll(shown).toEqual([es.push.restOver]);
});

test("saving a set counts the rest, which can be skipped and never blocks (REQ-REST)", async ({ page }) => {
  await page.clock.install();
  await page.reload();
  await expect(page.getByText(/Descansa 2 min/)).toBeVisible();
  await chooseWork(page);
  const thumb = page.getByRole("button", { name: /^Guardar serie \d ·/ });
  await page.getByRole("button", { name: "Guardar serie 1", exact: true }).click();
  const timer = page.getByRole("timer");
  await expect(timer).toHaveText(/^(2:00|1:5\d)$/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.clock.fastForward(60_000);
  await expect(timer).toHaveText(/^(1:00|0:5\d)$/);
  const before = await thumb.boundingBox();
  await page.clock.fastForward(61_000);
  await expect(page.getByText("Descanso cumplido")).toBeVisible();
  expect((await thumb.boundingBox())!.y).toBeCloseTo(before!.y, 0);
  await thumb.click();
  await expect(timer).toBeVisible();
  await page.getByRole("button", { name: "Saltar el descanso" }).click();
  await expect(timer).toHaveCount(0);
  await page.reload();
  await expect(thumb).toHaveText(/^Guardar serie 3/);
  await expect(timer).toHaveCount(0);
  // Tras la última serie no queda nada para lo que descansar.
  await thumb.click();
  await expect(page.getByRole("button", { name: "Terminar entreno" })).toBeVisible();
  await expect(timer).toHaveCount(0);
});

test("the warm-ups can be skipped for today and brought back (REQ-WARM-9)", async ({ page }) => {
  const warmups = page.getByRole("button", { name: /^Guardar aproximación \d$/ });
  const skip = page.getByRole("button", { name: "Saltar aproximaciones" });
  await expect(skip).toBeVisible();
  await chooseWork(page);
  await expect(warmups).toHaveCount(3);
  await skip.click();
  await expect(warmups).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Guardar serie 1 ·/ })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Recuperarlas" }).click();
  await expect(warmups).toHaveCount(3);
});

test("working with the empty bar still shows a warm-up (REQ-WARM-10)", async ({ page }) => {
  await chooseWork(page, "20");
  await expect(page.getByRole("button", { name: "Guardar aproximación 1 · 20 kg × 3" })).toBeVisible();
});
