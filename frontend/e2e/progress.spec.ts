// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test, type Page } from "@playwright/test";
import { colors } from "@matias/design-tokens";
import { es } from "@matias/i18n";
import AxeBuilder from "@axe-core/playwright";
import { chooseWork, count, createRoutineWithBench, seedLastWeek } from "./helpers";

/** Sin historial la app pide el peso: se guarda una serie desde la hoja. */
async function saveFirstSet(page: Page) {
  await createRoutineWithBench(page);
  await page.goto("/app");
  await chooseWork(page, "20");
  await page.getByRole("button", { name: "Guardar serie 1", exact: true }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");
}

test("filters survive leaving the screen and reloading", async ({ page }) => {
  await saveFirstSet(page);
  await page.goto("/app/progress");
  await page.getByText("6 meses").click();
  await expect(page).toHaveURL(/range=6m/);
  await page.getByRole("link", { name: "Hoy" }).click();
  await page.getByRole("link", { name: "Progreso" }).click();
  await expect(page.getByRole("radio", { name: "6 meses" })).toBeChecked();
  await page.reload();
  await expect(page.getByRole("radio", { name: "6 meses" })).toBeChecked();
});

test("the period filter governs the figures and the muscles", async ({ page }) => {
  await createRoutineWithBench(page);
  await seedLastWeek(page, [[60, 10], [60, 9]]);
  await page.goto("/app/progress?range=4w");
  const summary = page.getByLabel("Resumen");
  await expect(summary.getByText("Entrenos, 4 sem")).toBeVisible();
  await expect(summary.getByText("Series, 4 sem")).toBeVisible();
  await page.getByText("6 meses").click();
  await expect(summary.getByText("Entrenos, 6 meses")).toBeVisible();
  await expect(summary.getByText("Entrenos, 4 sem")).toHaveCount(0);
});

test("a double tap on today's weight keeps one entry, and saving again corrects it (category A)", async ({ page }) => {
  await page.goto("/app/progress");
  for (const weight of ["78,4", "78,2"]) {
    await page.getByRole("button", { name: "Registrar peso" }).click();
    await page.getByLabel("Peso (kg)").fill(weight);
    await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).dblclick();
    await expect(page.getByRole("dialog")).toBeHidden();
  }
  await expect(page.getByText("Tu promedio es 78,2 kg")).toBeVisible();
  expect(await count(page, "bodyWeightEntry")).toBe(1);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("a past set can be corrected from its workout", async ({ page }) => {
  await saveFirstSet(page);
  await page.getByRole("button", { name: "Terminar", exact: true }).click();
  await page.getByRole("button", { name: "Finalizar igual" }).click();
  await expect(page.getByText("¡Eso es! Entreno guardado")).toBeVisible();
  await page.goto("/app/progress");
  await page.getByRole("button", { name: /1 serie · Press de banca con barra/ }).click();
  await page.getByRole("button", { name: /^Corregir serie 1/ }).click();
  await page.getByLabel("Peso (kg)").fill("62,5");
  await page.getByRole("button", { name: "Guardar cambios" }).dblclick();
  await expect(page.getByRole("button", { name: /^Corregir serie 1 de .*62,5 kg/ })).toBeVisible();
  expect(await count(page, "setEntry")).toBe(1);
});

test("a workout logged later moves to the day it was done, and the streak counts that day (REQ-SESSION-8)", async ({ page }) => {
  const day = (ahead: number) => page.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); }, ahead);
  await saveFirstSet(page);
  await page.getByRole("button", { name: "Terminar", exact: true }).click();
  await page.getByRole("button", { name: "Finalizar igual" }).click();
  await page.getByRole("button", { name: "Corregir series o fecha" }).click();
  await page.getByLabel("¿Qué día lo hiciste?").fill(await day(1));
  await page.getByRole("button", { name: "Guardar", exact: true }).click();
  await expect(page.getByText("Elige hoy o un día anterior.")).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByLabel("¿Qué día lo hiciste?").fill(await day(-2));
  await page.getByRole("button", { name: "Guardar", exact: true }).dblclick();
  await expect(page.getByText("¡Eso es! Entreno guardado")).toBeHidden();
  await page.goto("/app/progress");
  await page.getByRole("button", { name: /1 serie · Press de banca con barra/ }).click();
  await expect(page.getByLabel("¿Qué día lo hiciste?")).toHaveValue(await day(-2));
  expect([await count(page, "workoutSession"), await count(page, "setEntry")]).toEqual([1, 1]);
});

test("signed out the profile works in this browser, and erasing the local data takes two steps", async ({ page }) => {
  await createRoutineWithBench(page);
  await seedLastWeek(page, [[60, 10], [60, 9], [60, 8]]);
  await page.goto("/app/profile");
  await expect(page.getByRole("main").getByRole("link", { name: "Iniciar sesión" })).toBeVisible();
  await page.getByRole("button", { name: /^Edad/ }).click();
  await page.getByRole("dialog").getByLabel(es.ownAccount.birth.field).fill("1961-03-14");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/^\d+ años · 14 de marzo de 1961$/)).toBeVisible();
  await page.getByRole("button", { name: /^Semana de descarga/ }).click();
  // Tres series normales quedan en dos.
  await expect(page.getByRole("dialog").getByText("2 × 8 · 60 kg")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).dblclick();
  await expect(page.getByRole("button", { name: /^Semana de descarga Del/ })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Invitar persona" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Mi gimnasio/ })).toBeVisible();
  await page.getByRole("button", { name: "Borrar mis datos" }).click();
  // El segundo toque de un doble toque cae en «Conservar mis datos»: cierra y no borra.
  await page.getByRole("button", { name: "Quiero borrar todo" }).dblclick();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await count(page, "routine")).toBe(1);
  await page.getByRole("button", { name: "Borrar mis datos" }).click();
  await page.getByRole("button", { name: "Quiero borrar todo" }).click();
  await page.getByRole("button", { name: "Sí, borrar para siempre" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByRole("heading", { name: es.today.noRoutine.title })).toBeVisible();
});

test("without a choice the theme follows the system", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/app/profile");
  await expect(page.getByRole("radio", { name: "Oscuro" })).toBeChecked();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
});

test("the chosen theme applies before paint and survives a reload", async ({ page }) => {
  await page.goto("/app/profile");
  await page.getByText("Oscuro").click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "Oscuro" })).toBeChecked();
});

test("the landing demo is usable, not a picture", async ({ page }) => {
  await page.goto("/");
  const demo = page.getByRole("group", { name: /^Demostración/ });
  await demo.getByText("lb", { exact: true }).click();
  await demo.getByRole("button", { name: /^Guardar serie 1 · 145 lb/ }).click();
  await demo.getByRole("button", { name: /^Corregir serie 1: 145/ }).click();
  await page.getByLabel("Peso (lb)").fill("150");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar serie 1" }).click();
  await expect(demo.getByRole("button", { name: /^Corregir serie 1: 150/ })).toBeVisible();
});

test("search engines get the guides, the structured data and nothing from the app", async ({ page, request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /app/");
  expect(robots).toContain("Content-Signal: search=yes, ai-input=yes, ai-train=no");
  expect(robots).toContain("User-agent: GPTBot");
  // Quien visita por encargo de una persona no está entre los excluidos.
  for (const visitor of ["ChatGPT-User", "Claude-User", "PerplexityBot", "OAI-SearchBot"]) expect(robots).not.toContain(visitor);
  expect(await (await request.get("/llms.txt")).text()).toContain("https://matias.test/guides/double-progression");
  const image = await request.get("/brand/share.png");
  expect(image.status()).toBe(200);
  // WhatsApp descarta imágenes pesadas.
  expect((await image.body()).length).toBeLessThan(300_000);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  expect(sitemap).toContain("/guides/double-progression");
  expect(sitemap).not.toContain("/app");
  for (const path of ["/", "/about", "/changelog", "/guides", "/guides/double-progression"]) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://matias.test/brand/share.png");
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", path === "/" ? es.site.card.title : await page.title());
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  }
  await page.goto("/guides");
  await page.getByRole("link", { name: /^Fuerza relativa/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Fuerza relativa");
  await expect(page.getByRole("row", { name: /ajustada/ })).toContainText("+9 %");
  await page.reload();
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(data["@graph"][0]["@type"]).toBe("Article");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/guides\/relative-strength$/);
});

test("the changelog is one click away and reads well", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Novedades" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Novedades" })).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("the training start and the level it suggests stay after a reload", async ({ page }) => {
  await page.goto("/app/profile");
  await page.getByRole("button", { name: /^Entrenas desde/ }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Año").selectOption("2020");
  await sheet.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/2020/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Nivel Avanzado" })).toBeVisible();
});

test("strength starts from today's marks and opens an exercise, without a flat 0 % line", async ({ page }) => {
  await saveFirstSet(page);
  await page.goto("/app/progress");
  const panel = page.getByRole("region", { name: "Fuerza" });
  await expect(panel.getByRole("heading", { name: "Llevas 1 serie" })).toBeVisible();
  await expect(panel.getByText("0 %")).toHaveCount(0);
  await panel.getByRole("button", { name: "Pecho", exact: true }).click();
  await expect(panel.getByRole("heading", { name: "En Pecho llevas 1 serie" })).toBeVisible();
  await panel.getByRole("group", { name: "Por dentro" }).getByRole("button", { name: /^Press de banca con barra/ }).click();
  await expect(page).toHaveURL(/exercise=/);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await panel.getByRole("button", { name: "Todo el cuerpo" }).click();
  await expect(panel.getByRole("heading", { name: "Llevas 1 serie" })).toBeVisible();
});

test("the weekly weigh-in is asked in Hoy and saved once", async ({ page }) => {
  await createRoutineWithBench(page);
  await page.goto("/app");
  const notice = page.getByRole("region", { name: "Hoy toca pesarte" });
  await notice.getByRole("button", { name: "Registrar peso" }).click();
  await page.getByLabel("Peso (kg)").fill("77,5");
  await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).dblclick();
  await expect(notice).toBeHidden();
  expect(await count(page, "bodyWeightEntry")).toBe(1);
});

test("each period counts the workouts inside it", async ({ page }) => {
  await createRoutineWithBench(page);
  for (const days of [10, 60, 150, 400]) await seedLastWeek(page, [[60, 10], [60, 10], [60, 10]], days);
  await page.goto("/app/progress");
  for (const [range, sessions] of [["4 sem", 1], ["12 sem", 2], ["6 meses", 3], ["Todo", 4]] as const) {
    await page.getByText(range, { exact: true }).click();
    await expect(page.getByLabel("Resumen").getByText(`Entrenos, ${range}`).locator("..")).toContainText(new RegExp(`(^|\\D)${sessions}(\\D|$)`));
  }
});

test("a routine remembers since when it is followed, and the date can be removed (REQ-ROUTINE-10)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const t = es.routines.mine.since;
  await createRoutineWithBench(page);
  await page.getByRole("button", { name: es.routines.mine.open }).click();
  await page.getByRole("button", { name: new RegExp(`^${t.action}`) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel(es.profile.since.month).selectOption("03");
  await sheet.getByLabel(es.profile.since.year).selectOption("2024");
  // axe no debe medir el contraste a mitad del fundido de la hoja.
  await expect(page.getByRole("dialog").last()).toHaveCSS("opacity", "1");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await sheet.getByRole("button", { name: es.app.save }).click();
  await expect(page.getByText("La sigues desde marzo de 2024")).toBeVisible();
  await page.getByRole("button", { name: new RegExp(`^${t.action}`) }).click();
  await sheet.getByRole("button", { name: es.profile.since.remove }).click();
  await expect(page.getByText(/^La sigues desde/)).toHaveCount(0);
});

test("without an account there can be several routines, and nothing to publish", async ({ page }) => {
  await createRoutineWithBench(page);
  await page.getByRole("button", { name: es.routines.mine.open }).click();
  await page.getByRole("button", { name: new RegExp(`^${es.routines.mine.duplicate}`) }).dblclick();
  await expect(page.getByText(/^Copia de/)).toBeVisible();
  expect(await count(page, "routine")).toBe(2);
  await expect(page.getByRole("button", { name: new RegExp(`^${es.routines.mine.publish}`) })).toHaveCount(0);
  await expect(page.getByRole("link", { name: es.routines.mine.community })).toHaveCount(0);
});

test("the streak is always on the profile, before the first workout too", async ({ page }) => {
  await page.goto("/app/profile");
  await expect(page.getByRole("heading", { name: es.progress.consistency.title })).toBeVisible();
  await createRoutineWithBench(page);
  await page.goto("/app/profile");
  await expect(page.getByText(es.progress.consistency.current)).toBeVisible();
});

test("the install button opens the browser dialog and goes away once installed (REQ-SITE-6)", async ({ page }) => {
  for (const path of ["/", "/app/profile"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const button = page.getByRole("button", { name: es.profile.install.title });
    await expect(button).toHaveCount(0);
    // Playwright no ofrece instalar: se simula el aviso del navegador.
    await expect(async () => {
      await page.evaluate(() => window.dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt: async () => { document.title = "prompted"; } })));
      await expect(button).toBeVisible({ timeout: 500 });
    }).toPass();
    await button.click();
    await expect(page).toHaveTitle("prompted");
    await expect(button).toHaveCount(0);
  }
});

test("the bars of the phone follow the theme seen in the app, also on Samsung Internet (REQ-SITE-8)", async ({ page, browser }) => {
  const samsung = await (await browser.newContext({ userAgent: "Mozilla/5.0 (Linux; Android 15; SAMSUNG SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36" })).newPage();
  for (const [tab, prefix] of [[page, ""], [samsung, "samsung-"]] as const) {
    await tab.emulateMedia({ colorScheme: "light" });
    // El navegador usa el primero que encuentra.
    const manifest = tab.locator('link[rel="manifest"]').first();
    const topBar = tab.locator('meta[name="theme-color"]').first();
    for (const path of ["/", "/app/profile"]) {
      await tab.goto(path);
      await expect(manifest).toHaveAttribute("href", `/manifests/${prefix}light.webmanifest`);
      await expect(topBar).toHaveAttribute("content", colors.light.bg);
    }
    // El teléfono sigue en claro: manda lo que se eligió en la app.
    await tab.getByText("Oscuro").click();
    await expect(manifest).toHaveAttribute("href", `/manifests/${prefix}dark.webmanifest`);
    await expect(topBar).toHaveAttribute("content", colors.dark.bg);
  }
  await samsung.context().close();
  for (const theme of ["light", "dark"] as const) {
    const [usual, own] = await Promise.all(["", "samsung-"].map(async (prefix) => (await page.request.get(`/manifests/${prefix}${theme}.webmanifest`)).json()));
    const color = colors[theme].surface;
    expect(usual).toMatchObject({ id: "/app", start_url: "/app", scope: "/", theme_color: color, background_color: color });
    // El dibujo sin cuadro es el más grande, y solo le sirve a la pantalla de inicio.
    const splash = { src: `/brand/splash-${theme}.png`, sizes: "1024x1024", type: "image/png" };
    expect(usual.icons.at(-1)).toEqual({ ...splash, purpose: "maskable" });
    expect(own).toEqual({ ...usual, icons: [usual.icons[0], splash] });
    for (const { src } of usual.icons) expect((await page.request.get(src)).status()).toBe(200);
  }
});

test("iPhone gets an opening image of the exact size of its screen (REQ-SITE-8)", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: false }));
  await page.goto("/app");
  const link = page.locator('link[rel="apple-touch-startup-image"]');
  await expect(link).toHaveCount(1);
  const [size, screenSize] = await link.evaluate(async (element: HTMLLinkElement) => {
    const image = new Image();
    image.src = element.href;
    await image.decode();
    return [[image.width, image.height], [screen.width * devicePixelRatio, screen.height * devicePixelRatio].map(Math.floor)];
  });
  expect(size).toEqual(screenSize);
});

test("on iPhone the install button shows the steps, and not inside the installed app (REQ-SITE-6)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: false, configurable: true }));
  await page.goto("/app/profile");
  await page.getByRole("button", { name: es.profile.install.title }).click();
  await expect(page.getByRole("dialog").getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true, configurable: true }));
  await page.reload();
  await expect(page.getByText(es.profile.app, { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: es.profile.install.title })).toHaveCount(0);
});

test("a day off is one tap and can be undone, and several pauses are listed, edited and deleted (REQ-PROGRESS-6)", async ({ page }) => {
  const pause = es.profile.pause;
  await createRoutineWithBench(page);
  await page.goto("/app");
  await page.getByRole("button", { name: es.today.pausedDay.skip }).dblclick();
  await expect(page.getByRole("heading", { name: es.today.pausedDay.title })).toBeVisible();
  await expect(page.getByText("0 de 6, con 1 día en pausa")).toBeVisible();
  expect(await count(page, "pausePeriod")).toBe(1);
  await page.getByRole("button", { name: es.today.pausedDay.resume }).click();
  await expect(page.getByRole("button", { name: es.today.pausedDay.skip })).toBeVisible();
  expect(await count(page, "pausePeriod")).toBe(0);

  await page.getByRole("button", { name: es.today.pausedDay.skip }).click();
  await expect(page.getByRole("heading", { name: es.today.pausedDay.title })).toBeVisible();
  await page.getByRole("button", { name: es.today.pausedDay.resume }).click();
  await expect(page.getByRole("button", { name: es.today.work.choose })).toBeVisible();

  await page.goto("/app/profile");
  await page.getByRole("button", { name: new RegExp(`^${pause.title}`) }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: pause.week, exact: true }).click();
  await expect(sheet.getByRole("button", { name: pause.week, exact: true })).toBeDisabled();
  await sheet.getByRole("button", { name: pause.dates }).click();
  await sheet.getByLabel(es.profile.period.from).fill("2026-03-02");
  await sheet.getByLabel(es.profile.period.to).fill("2026-03-04");
  await sheet.getByRole("button", { name: es.app.save }).click();
  // La de marzo ya pasó: queda guardada detrás del botón.
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  await sheet.getByRole("button", { name: "Ver anteriores (1)" }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(2);
  await sheet.getByRole("button", { name: /^Cambiar la pausa .*mar/ }).click();
  await sheet.getByLabel(es.profile.period.to).fill("2026-03-02");
  await sheet.getByRole("button", { name: es.app.save }).click();
  await sheet.getByRole("button", { name: /^Borrar la pausa «El 2 de mar/ }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(1);
  await sheet.getByRole("button", { name: es.app.close }).click();
  await expect(page.getByRole("heading", { name: es.progress.consistency.pausedWeek })).toBeVisible();
});
