// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, test } from "@playwright/test";
import { createRoutineWithBench } from "./helpers";

// Quien usa la app sin cuenta no puede costar nada: ni la API, ni el proveedor de identidad, ni terceros.
test("training without an account never talks to a server other than the static host", async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    const isStatic = url.origin === baseURL && ["GET", "HEAD"].includes(request.method()) && !/^\/(v1|oidc|internal)\//.test(url.pathname);
    if (!isStatic && url.protocol.startsWith("http")) foreign.push(`${request.method()} ${request.url()}`);
  });
  await page.goto("/");
  await createRoutineWithBench(page);
  for (const path of ["/app", "/app/progress", "/app/gym", "/app/exercises", "/app/profile", "/app/sign-in", "/app/routines", "/app/routines/community", "/app/coaches", "/app/coaches/athlete", "/app/admin/users", "/app/admin/catalog", "/app/admin/routines"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(foreign).toEqual([]);
});

test("the public site does not download the app", async ({ page }) => {
  let scripts = 0;
  let database = false;
  page.on("response", async (response) => {
    if (!response.url().endsWith(".js")) return;
    const body = await response.text();
    scripts += body.length;
    database ||= body.includes("DexieError");
  });
  await page.goto("/", { waitUntil: "networkidle" });
  expect(scripts).toBeGreaterThan(0);
  expect(database).toBe(false);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});
