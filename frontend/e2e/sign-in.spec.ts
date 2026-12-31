// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { es } from "@matias/i18n";
import { createRoutineWithBench } from "./helpers";

// El service worker haría él las peticiones a la API y se saltaría los servidores de mentira.
test.use({ serviceWorkers: "block" });

type Options = { first?: boolean; consented?: boolean; disabled?: boolean; role?: "USER" | "ADMIN" };
const USER_ID = "0193f6c2-0000-7000-8000-000000000001";

/** Proveedor de identidad y API de mentira, con sus cabeceras CORS. Devuelve lo que se pidió. */
async function fakeServers(page: Page, { first = false, consented = true, disabled = false, role = "USER" }: Options = {}) {
  const calls: string[] = [];
  const operations = new Set<string>();
  const edits: unknown[] = [];
  const editsFail = [true];
  let accepted = consented;
  let sessionOk = true;
  let down = false;
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*, Authorization, Content-Type, X-Amz-Target, X-Client-Version", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE" };
  const tokens = { AuthenticationResult: { AccessToken: "access", ExpiresIn: 3600, RefreshToken: "refresh" } };
  await page.route("https://auth.matias.test/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const operation = request.headers()["x-amz-target"]!.split(".")[1]!;
    const body = request.postDataJSON() as { AuthParameters?: { PASSWORD: string } };
    calls.push(operation);
    const reply = (status: number, json: unknown) => route.fulfill({ status, headers: cors, json });
    if (operation === "InitiateAuth" && body.AuthParameters!.PASSWORD === "wrong") return reply(400, { __type: "NotAuthorizedException", message: "Incorrect username or password." });
    if (operation === "InitiateAuth" && first) return reply(200, { ChallengeName: "NEW_PASSWORD_REQUIRED", Session: "s" });
    if (operation === "GetTokensFromRefreshToken" && !sessionOk) return reply(400, { __type: "NotAuthorizedException", message: "Refresh Token has been revoked" });
    if (operation === "ChangePassword" && (request.postDataJSON() as { PreviousPassword: string }).PreviousPassword === "wrong") return reply(400, { __type: "NotAuthorizedException", message: "Incorrect username or password." });
    if (operation === "UpdateUserAttributes") return (request.postData() ?? "").includes("beto@") ? reply(400, { __type: "AliasExistsException" }) : reply(200, {});
    if (operation === "ForgotPassword") return reply(400, { __type: "UserNotFoundException" });
    return reply(200, ["ConfirmForgotPassword", "RevokeToken"].includes(operation) ? {} : tokens);
  });
  await page.route("https://api.matias.test/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const path = new URL(request.url()).pathname;
    calls.push(`${request.method()} ${path}`);
    if (disabled) return route.fulfill({ status: 403, headers: cors, json: { code: "USER_DISABLED" } });
    if (path === "/v1/me/consent") { accepted = true; return route.fulfill({ status: 204, headers: cors }); }
    if (path === "/v1/me" && request.method() !== "GET") { edits.push(request.method() === "PATCH" ? request.postDataJSON() : "DELETE"); return route.fulfill({ status: request.method() === "PATCH" ? 200 : 204, headers: cors, ...(request.method() === "PATCH" && { json: {} }) }); }
    if (path === "/v1/me") return route.fulfill({ headers: cors, json: { id: USER_ID, displayName: "Ana", timeZone: "America/Bogota", role, consent: { accepted, requiredVersion: "2026-12" } } });
    if (down) return route.fulfill({ status: 503, headers: cors, json: { code: "SERVICE_UNAVAILABLE" } });
    if (path === "/v1/sync/pull") return route.fulfill({ headers: cors, json: { changes: [], nextCursor: "c1", hasMore: false } });
    if (path === "/v1/sync/stats") return route.fulfill({ headers: cors, json: { counts: { setEntry: 3 } } });
    if (path === "/v1/coaching/links" && request.method() === "GET") return route.fulfill({ headers: cors, json: { links: [{ id: "l1", role: "ATHLETE", personId: "p1", personName: "Caro", status: "PENDING", createdAt: "2026-12-01T00:00:00Z", acceptedAt: null }, { id: "l2", role: "COACH", personId: "a1", personName: "Beto", status: "ACTIVE", createdAt: "2026-12-01T00:00:00Z", acceptedAt: "2026-12-01T00:00:00Z" }] } });
    if (path === "/v1/coaching/athletes/a1/sync/pull") return route.fulfill({ headers: cors, json: { changes: [], nextCursor: "c1", hasMore: false } });
    if (path === "/v1/me/export") return route.fulfill({ headers: cors, json: { from: "server" } });
    if (path === "/v1/coaching/changes") return route.fulfill({ headers: cors, json: { items: [], nextCursor: null } });
    if (path === "/v1/coaching/invite-code") return route.fulfill({ status: 201, headers: cors, json: { code: "ABCD2345", expiresAt: "2026-12-23T12:00:00Z" } });
    if (path === "/v1/coaching/links/l1/accept") { edits.push(request.postDataJSON()); return route.fulfill({ status: 204, headers: cors }); }
    if (path === "/v1/routines/public" && new URL(request.url()).searchParams.get("q") === "nada") return route.fulfill({ headers: cors, json: { items: [] } });
    if (path === "/v1/admin/routines/r9/unpublish") return route.fulfill({ status: 204, headers: cors });
    if (path === "/v1/me/birth-date") { edits.push(request.postDataJSON()); return route.fulfill({ status: 204, headers: cors }); }
    if (path === "/v1/admin/catalog/exercises") { edits.push(request.postDataJSON(), request.headers()["idempotency-key"]); return route.fulfill({ status: 201, headers: cors, json: {} }); }
    if (/^\/v1\/admin\/catalog\/exercises\/[^/]+\/archive$/.test(path)) return route.fulfill({ status: 200, headers: cors, json: {} });
    if (path === "/v1/routines/public") return route.fulfill({ headers: cors, json: { items: [{ id: "r9", name: "Torso y pierna", author: "Beto", mine: false, workoutDays: 2, days: [{ dayOfWeek: 1, title: "Torso" }, { dayOfWeek: 4, title: "Pierna" }], exercises: 9, sets: 27, muscles: ["CHEST", "BACK", "QUADS", "GLUTES", "BICEPS"] }] } });
    if (path === "/v1/routines/public/r9") return route.fulfill({ headers: cors, json: { id: "r9", name: "Torso y pierna", visibility: "PUBLIC", days: [{ dayOfWeek: 1, kind: "WORKOUT", title: "Torso", exercises: [{ exerciseId: "e1", name: "Press de banca", position: 0, sets: 3, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true }, { exerciseId: "e2", name: "Plancha", measure: "SECONDS", position: 1, sets: 3, repMin: 30, repMax: 60, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false }] }] } });
    if (path === "/v1/routines/r9/copy") { edits.push(request.headers()["idempotency-key"]); return route.fulfill({ status: 201, headers: cors, json: { id: "r10", name: "Torso y pierna", visibility: "PRIVATE", days: [] } }); }
    if (path.startsWith("/v1/admin/users")) {
      if (request.method() === "POST") { edits.push(request.postDataJSON(), request.headers()["idempotency-key"]); return route.fulfill({ status: 201, headers: cors, json: {} }); }
      return route.fulfill({ headers: cors, json: { items: [{ id: "s1", email: "beto@example.com", displayName: "Beto", role: "USER", status: "INVITED", createdAt: "2026-12-01T00:00:00Z" }], nextCursor: null } });
    }
    if (path.startsWith("/v1/admin/catalog/exercises/")) { edits.push(request.postDataJSON()); return route.fulfill({ status: editsFail.shift() ? 503 : 200, headers: cors, json: {} }); }
    if (path.startsWith("/v1/notifications/")) {
      if (request.method() !== "DELETE") edits.push(request.postDataJSON());
      return request.method() === "POST" ? route.fulfill({ status: 201, headers: cors, json: { id: "n1" } }) : route.fulfill({ status: 204, headers: cors });
    }
    const { operations: sent } = request.postDataJSON() as { operations: Array<{ opId: string }> };
    // La API real rechaza el lote entero por un campo que el contrato no tiene.
    if (sent.some((op) => Object.keys(op).some((key) => !["opId", "entity", "action", "entityId", "clientUpdatedAt", "payload"].includes(key)))) return route.fulfill({ status: 422, headers: cors, json: { code: "VALIDATION_FAILED" } });
    sent.forEach((op) => operations.add(op.opId));
    return route.fulfill({ headers: cors, json: { results: sent.map((op) => ({ opId: op.opId, status: "APPLIED" })) } });
  });
  return { calls, operations, edits, endSession: () => { sessionOk = false; }, setDown: (value: boolean) => { down = value; } };
}

async function signIn(page: Page, password = "right") {
  await page.goto("/app/sign-in");
  await page.getByLabel("Correo").fill("ana@example.com");
  await page.getByLabel("Contraseña").fill(password);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
}

test("signing in syncs, and signing out leaves nothing on the device", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await expect.poll(() => server.calls).toContain("GET /v1/sync/pull");
  await createRoutineWithBench(page);
  await expect.poll(() => server.operations.size, { timeout: 15_000 }).toBeGreaterThan(8);
  await page.goto("/app/profile");
  await expect(page.getByRole("button", { name: /Todo sincronizado/ })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cerrar sesión", exact: true }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect(server.calls).toContain("RevokeToken");
  await expect.poll(() => page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).not.toContain(`matias-${USER_ID}`);
});

test("a deleted notice stays deleted after signing out and back in (REQ-NOTICE-3)", async ({ page }) => {
  await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  // Entrar recarga la página: un toque antes de que React tome el HTML estático se pierde. Este título sale de la base.
  const ready = page.getByRole("heading", { name: es.today.noRoutine.title });
  await expect(ready).toBeVisible();
  const bell = page.getByRole("navigation").getByRole("button", { name: /^Avisos/ });
  await bell.click();
  await page.getByRole("dialog").getByRole("button", { name: /^Eliminar el aviso/ }).click();
  await expect(page.getByRole("dialog").getByText(es.app.notices.none)).toBeVisible();
  await page.goto("/app/profile");
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Cerrar sesión/ }).click();
  await expect(page).toHaveURL(/\/app$/);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await expect(ready).toBeVisible();
  await bell.click();
  await expect(page.getByRole("dialog").getByText(es.app.notices.none)).toBeVisible();
});

test("the first sign-in asks for a password and for consent before letting anyone in", async ({ page }) => {
  const server = await fakeServers(page, { first: true, consented: false });
  await signIn(page, "temporary");
  await page.getByLabel("Contraseña nueva").fill("Una-Nueva-1");
  await page.getByRole("button", { name: "Guardar y entrar" }).click();
  await expect(page.getByRole("heading", { name: "Tus datos" })).toBeVisible();
  // Saltarse la pantalla por la URL deja a la persona sin cuenta, no dentro de ella.
  await page.getByRole("button", { name: "Aceptar y entrar" }).click();
  expect(server.calls).not.toContain("PUT /v1/me/consent");
  for (const box of await page.getByRole("checkbox").all()) await box.check();
  await page.getByRole("button", { name: "Aceptar y entrar" }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect(server.calls).toContain("PUT /v1/me/consent");
});

test("a wrong password and a disabled account are refused with plain words", async ({ page }) => {
  const server = await fakeServers(page, { disabled: true });
  await signIn(page, "wrong");
  await expect(page.locator("main").getByRole("alert")).toHaveText("El correo o la contraseña no coinciden.");
  await page.getByLabel("Contraseña").fill("right");
  await page.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("desactivada");
  await page.goto("/app");
  await page.waitForTimeout(500);
  expect(server.calls.filter((c) => c.includes("/v1/sync"))).toEqual([]);
});

test("recovering a password never says whether the account exists", async ({ page }) => {
  await fakeServers(page);
  await page.goto("/app/sign-in");
  await page.getByRole("button", { name: "¿Olvidaste tu contraseña?" }).click();
  await page.getByLabel("Correo").fill("nobody@example.com");
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page.getByText("Si nobody@example.com tiene cuenta")).toBeVisible();
  await page.getByLabel("Código").fill("123456");
  await page.getByLabel("Contraseña nueva").fill("Una-Nueva-1");
  await page.getByRole("button", { name: "Cambiar contraseña" }).dblclick();
  await expect(page.getByRole("status").filter({ hasText: "Tu contraseña ya cambió" })).toBeVisible();
});

test("data from before signing in moves to the account once", async ({ page }) => {
  const server = await fakeServers(page);
  await createRoutineWithBench(page);
  await signIn(page);
  await page.getByRole("button", { name: "Pasarlos a mi cuenta" }).dblclick();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/routines");
  await expect(page.getByText("Press de banca con barra").filter({ visible: true }).first()).toBeVisible();
  // Una rutina, siete días y un ejercicio: ni uno repetido.
  await expect.poll(() => server.operations.size, { timeout: 15_000 }).toBe(9);
});

test("the landing offers to sign in only without an open session (REQ-ACCOUNT-14)", async ({ page }, { project }) => {
  await fakeServers(page);
  const link = page.getByRole("banner").getByRole("link", { name: "Iniciar sesión" });
  await page.goto("/");
  // En el celular el encabezado solo tiene el botón de la app.
  if (project.name === "desktop") await expect(link).toBeVisible();
  await expect(page.getByRole("link", { name: es.site.start }).first()).toBeVisible();
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/");
  await expect(page.getByRole("link", { name: es.site.start })).toHaveCount(0);
  await expect(page.getByRole("main").getByRole("link", { name: es.site.nav.open }).first()).toBeVisible();
  await expect(link).toHaveCount(0);
});

test("the header warns that accounts are by invitation before the sign-in screen (REQ-ACCOUNT-15)", async ({ page }, { project }) => {
  // En el celular el encabezado no tiene este enlace.
  test.skip(project.name === "phone");
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: es.account.signIn }).click();
  const notice = page.getByRole("dialog", { name: es.site.gate.title });
  await expect(notice.getByRole("link", { name: es.site.start })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await notice.getByRole("link", { name: es.account.signIn }).click();
  await expect(page).toHaveURL(/\/app\/sign-in$/);
});

test("an ended session keeps the data, stops asking the server and offers to sign in", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await expect.poll(() => server.calls).toContain("GET /v1/sync/pull");
  await createRoutineWithBench(page);
  server.endSession();
  await page.reload();
  await expect(page.getByText(/^Tu sesión expiró, pero lo que/)).toBeVisible();
  await expect(page.getByText("Press de banca con barra").filter({ visible: true }).first()).toBeVisible();
  const before = server.calls.length;
  await page.goto("/app");
  await expect(page.getByText(/^Tu sesión expiró, pero lo que/)).toBeVisible();
  await page.waitForTimeout(500);
  expect(server.calls.length).toBe(before);
});

test("no URL creates an account and the sign-in screen is accessible", async ({ page }) => {
  for (const path of ["/app/sign-up", "/app/register", "/app/admin", "/sign-up"]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
  await page.goto("/app/sign-in");
  await expect(page.getByText("El acceso es por invitación.")).toBeVisible();
  await expect(page.getByText(/crear (una )?cuenta|reg[ií]str/i)).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("an admin edits the catalog exercise itself, and a failure is said without losing what was typed", async ({ page }) => {
  const server = await fakeServers(page, { role: "ADMIN" });
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/exercises");
  await page.getByRole("button", { name: /^Press de banca con barra/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Editar para todos" }).click();
  await dialog.getByLabel("Nombre").fill("Press de banca");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByRole("alert")).toContainText("No se pudo guardar");
  await expect(dialog.getByLabel("Nombre")).toHaveValue("Press de banca");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByRole("button", { name: "Editar para todos" })).toBeVisible();
  expect(server.edits.at(-1)).toMatchObject({ name: "Press de banca", muscles: expect.arrayContaining([{ muscle: "CHEST", role: "PRIMARY" }, { muscle: "TRICEPS", role: "SECONDARY" }]) });
  expect(server.operations.size).toBe(0);
});

test("typing an admin or sign-up address gets nobody in (REQ-ACCOUNT-9)", async ({ page }) => {
  const server = await fakeServers(page);
  const missing = page.getByRole("heading", { name: es.notFound.title });
  for (const path of ["/app/admin/users", "/app/admin/catalog", "/app/admin/routines", "/app/coaches", "/register", "/app/register"]) {
    await page.goto(path);
    await expect(missing).toBeVisible();
  }
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  for (const path of ["/app/admin/users", "/app/admin/catalog", "/app/admin/routines"]) {
    await page.goto(path);
    await expect(missing).toBeVisible();
  }
  expect(server.calls.filter((c) => c.includes("/v1/admin"))).toEqual([]);
});

test("an admin sees the accounts and invites someone", async ({ page }) => {
  const server = await fakeServers(page, { role: "ADMIN" });
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/admin/users");
  await expect(page.getByRole("button", { name: /Beto/ })).toBeVisible();
  await page.getByRole("button", { name: es.people.invite }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(es.people.name).fill("Caro");
  await dialog.getByLabel(es.people.email).fill("caro@example.com");
  await dialog.getByRole("button", { name: es.people.send }).click();
  await expect(page.getByText("Invitación enviada a caro@example.com.")).toBeVisible();
  expect(server.edits[0]).toEqual({ email: "caro@example.com", displayName: "Caro", role: "USER" });
  expect(server.edits[1]).toMatch(/^[0-9a-f-]{36}$/);
});

test("a person gives their coach a code and authorizes the request", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/coaches");
  await page.getByRole("button", { name: es.coaching.createCode }).click();
  await expect(page.getByText("ABCD-2345")).toBeVisible();
  await page.getByRole("button", { name: es.coaching.accept, exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: es.coaching.authorize }).click();
  await expect.poll(() => server.edits).toEqual([{ authorizationVersion: "2026-12" }]);
});

/** Chromium sin interfaz no tiene servicio de push: el navegador es de mentira, lo demás no. */
async function fakePush(page: Page, permission: "granted" | "denied" | "default", { service = true } = {}) {
  await page.addInitScript(([answer, works]) => {
    let current: unknown = null;
    const pushManager = {
      getSubscription: async () => current,
      subscribe: async () => { if (!works) throw new DOMException("Registration failed - push service error", "AbortError"); return (current = { unsubscribe: async () => { current = null; return true; }, toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "p", auth: "a" } }) }); },
    };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve({ pushManager, showNotification: async () => undefined }), getRegistration: async () => ({ pushManager }), register: async () => ({ addEventListener() {} }), addEventListener() {} } });
    Notification.requestPermission = async () => answer;
  }, [permission, service] as const);
}

test("the daily notice is turned on once with a double tap, changes its hour, and leaves with the person", async ({ page }) => {
  const server = await fakeServers(page);
  await fakePush(page, "granted");
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  const notice = page.getByRole("checkbox", { name: /^Aviso diario/ });
  await notice.dblclick();
  await expect(notice).toBeChecked();
  expect(server.edits).toEqual([
    { localTime: "06:00", timeZone: expect.any(String), enabled: true },
    { endpoint: "https://fcm.googleapis.com/x", p256dh: "p", auth: "a" },
  ]);
  await page.getByLabel("Hora del aviso").selectOption("18:00");
  await expect.poll(() => server.edits.at(-1)).toMatchObject({ localTime: "18:00" });
  await expect(page.getByLabel("Hora del aviso")).toHaveValue("18:00");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Cerrar sesión/ }).click();
  await expect.poll(() => server.calls).toContain("DELETE /v1/notifications/subscriptions/n1");
});

test("a blocked permission is said and the daily notice stays off", async ({ page }) => {
  const server = await fakeServers(page);
  await fakePush(page, "denied");
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  const notice = page.getByRole("checkbox", { name: /^Aviso diario/ });
  await notice.click();
  await expect(page.getByRole("alert").filter({ hasText: "bloqueados" })).toBeVisible();
  await expect(notice).not.toBeChecked();
  expect(server.calls.some((c) => c.includes("notifications"))).toBe(false);
});

test("a dismissed permission and a browser without its push service are told apart (REQ-PUSH-9)", async ({ page, context }) => {
  const server = await fakeServers(page);
  await fakePush(page, "default");
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  const notice = page.getByRole("checkbox", { name: /^Aviso diario/ });
  await notice.click();
  await expect(page.getByRole("alert").filter({ hasText: es.push.dismissed })).toBeVisible();
  const other = await context.newPage();
  await fakePush(other, "granted", { service: false });
  await other.goto("/app/profile");
  await other.getByRole("checkbox", { name: /^Aviso diario/ }).click();
  await expect(other.getByRole("alert").filter({ hasText: es.push.noService })).toBeVisible();
  await expect(other.getByRole("checkbox", { name: /^Aviso diario/ })).not.toBeChecked();
  expect(server.calls.some((c) => c.includes("notifications"))).toBe(false);
});

test("a notice the server refuses says so with its support code (REQ-PUSH-9)", async ({ page }) => {
  await fakeServers(page);
  await fakePush(page, "granted");
  await page.route("**/v1/notifications/subscriptions", (route) => route.request().method() === "POST" ? route.fulfill({ status: 422, headers: { "Access-Control-Allow-Origin": "*" }, json: { code: "VALIDATION_FAILED", errorId: "MAT-7F3K2Q" } }) : route.fallback());
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  const notice = page.getByRole("checkbox", { name: /^Aviso diario/ });
  await notice.click();
  await expect(page.getByRole("alert").filter({ hasText: "MAT-7F3K2Q" })).toBeVisible();
  await expect(notice).not.toBeChecked();
});

test("a coach opens the routine of an athlete, edits it there and never mixes it with their own", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/coaches");
  await page.getByRole("link", { name: "Ver la rutina de Beto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Beto" })).toBeVisible();
  await page.getByRole("button", { name: es.coaching.athlete.create }).dblclick();
  await page.getByRole("button", { name: "Agregar ejercicio" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Press de banca con barra/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Listo" }).click();
  await expect(page.getByText(es.coaching.athlete.status.saved)).toBeVisible({ timeout: 15_000 });
  // Una rutina, siete días y un ejercicio, todo por la ruta del entrenado.
  expect(server.operations.size).toBe(9);
  expect(server.calls).toContain("POST /v1/coaching/athletes/a1/sync/push");
  expect(server.calls).not.toContain("POST /v1/sync/push");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.locator("main").getByText(es.coaching.athlete.views.progress, { exact: true }).click();
  await expect(page.getByText(es.coaching.athlete.noProgress)).toBeVisible();
  await page.goto("/app/routines");
  await expect(page.getByRole("button", { name: "Crear rutina" })).toBeVisible();
  // Sin vínculo activo no hay nada que ver, aunque se escriba la dirección.
  await page.goto("/app/coaches/athlete?athlete=p1");
  await expect(page.locator("main").getByRole("alert")).toHaveText(es.errors.COACH_LINK_NOT_ACTIVE);
});

test("a person changes their name, password and email, and deletes the account in two steps", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  const own = es.ownAccount;
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /^Nombre/ }).click();
  await dialog.getByLabel(own.name.title).fill("Ana María");
  await dialog.getByRole("button", { name: own.name.save }).click();
  await expect(page.getByText("Ana María").filter({ visible: true }).first()).toBeVisible();
  expect(server.edits).toEqual([{ displayName: "Ana María" }]);

  await page.getByRole("button", { name: /^Contraseña/ }).click();
  await dialog.getByLabel(own.password.current).fill("wrong");
  await dialog.getByLabel(es.account.fields.newPassword).fill("Una-Nueva-1");
  await dialog.getByRole("button", { name: own.password.save }).click();
  await expect(dialog.getByRole("alert")).toHaveText(own.password.wrong);
  await dialog.getByLabel(own.password.current).fill("right");
  await dialog.getByRole("button", { name: own.password.save }).click();
  await expect(dialog).toHaveCount(0);

  await page.getByRole("button", { name: /^Correo/ }).click();
  await dialog.getByLabel(own.email.field).fill("beto@example.com");
  await dialog.getByRole("button", { name: own.email.send }).click();
  await expect(dialog.getByRole("alert")).toHaveText(es.account.errors.EMAIL_TAKEN);
  await dialog.getByLabel(own.email.field).fill("nueva@example.com");
  await dialog.getByRole("button", { name: own.email.send }).click();
  await dialog.getByLabel(es.account.fields.code).fill("123456");
  await dialog.getByRole("button", { name: own.email.confirm }).click();
  await expect(page.getByRole("main").getByText("nueva@example.com", { exact: true })).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  await download;
  expect(server.calls).toContain("GET /v1/me/export");

  await page.getByRole("button", { name: own.remove.title }).click();
  await dialog.getByRole("button", { name: own.remove.first }).click();
  expect(server.edits).not.toContain("DELETE");
  await dialog.getByRole("button", { name: own.remove.confirm }).click();
  await expect(page).toHaveURL(/\/app$/);
  expect(server.edits).toContain("DELETE");
  await expect(page.getByRole("link", { name: es.account.signIn }).filter({ visible: true }).first()).toBeVisible();
});

test("several routines: one in use, publish, a new one, and copy from the community (REQ-ROUTINE)", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/routines");
  await expect(page.getByRole("link", { name: es.routines.setup.community })).toBeVisible();
  await createRoutineWithBench(page);
  await expect(page.getByRole("link", { name: es.routines.mine.community })).toBeVisible();
  const mine = page.getByRole("dialog", { name: "Mis rutinas" });
  await page.getByRole("button", { name: "Mis rutinas", exact: true }).click();
  await expect(mine.getByText("Privada, solo la ves tú")).toBeVisible();
  await mine.getByRole("button", { name: /^Hacer pública/ }).click();
  await expect(mine.getByText(/^Pública, /)).toBeVisible();
  // La hoja entra con un fundido: axe mediría el contraste a medio aparecer.
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await mine.getByRole("button", { name: "Nueva rutina" }).click();
  await page.getByLabel("Nombre de la rutina").fill("Segunda");
  await page.getByRole("button", { name: "Crear rutina" }).click();
  await expect(page.getByRole("textbox", { name: "Nombre de la rutina" })).toHaveValue("Segunda");
  await page.getByRole("button", { name: "Mis rutinas", exact: true }).click();
  await mine.getByRole("button", { name: "Usar Mi rutina" }).click();
  await expect(mine.getByRole("button", { name: "Usar Segunda" })).toBeVisible();
  await mine.getByRole("button", { name: "Borrar Segunda" }).click();
  await mine.getByRole("button", { name: /^Sí, borrar/ }).click();
  await expect(mine.getByText("Segunda")).toHaveCount(0);
  await mine.getByRole("link", { name: "Comunidad" }).click();
  const card = page.getByRole("button", { name: /Torso y pierna/ });
  await expect(card).toContainText("De Beto");
  const search = page.getByRole("searchbox");
  await search.fill("nada");
  await expect(page.getByText("Ninguna rutina se llama «nada».")).toBeVisible();
  await search.fill("");
  await expect(card).toContainText("Entrenas Lunes, Jueves");
  await expect(card).toContainText("27");
  await expect(card).toContainText("Pecho");
  await card.click();
  const detail = page.getByRole("dialog", { name: "Torso y pierna" });
  await expect(detail.getByText("Press de banca")).toBeVisible();
  await expect(detail.getByText("3 × 30–60 seg")).toBeVisible();
  // La hoja entra con un fundido: axe mediría el contraste a medio aparecer.
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await detail.getByRole("button", { name: "Copiar a mis rutinas" }).dblclick();
  await expect(detail.getByRole("status")).toContainText("ya está en tus rutinas");
  expect(server.calls.filter((c) => c === "POST /v1/routines/r9/copy")).toHaveLength(1);
});

test("with a session the profile opens: a deload week is created once, and nobody but an admin invites", async ({ page }) => {
  await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  await page.getByRole("button", { name: /^Semana de descarga/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).dblclick();
  await expect(page.getByRole("button", { name: /^Semana de descarga Del/ })).toHaveCount(1);
  const reminder = page.getByRole("checkbox", { name: /Recordarme pesarme/ });
  await reminder.click();
  await expect(reminder).not.toBeChecked();
  await expect(page.getByRole("button", { name: es.people.invite })).toHaveCount(0);
});

test("the sync button compares this device with the account and can fetch everything again", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  await page.getByRole("button", { name: /Todo sincronizado/ }).click();
  const sheet = page.getByRole("dialog", { name: es.dataCheck.title });
  await expect(sheet.getByRole("heading", { name: es.dataCheck.differs })).toBeVisible();
  await expect(sheet.getByRole("row", { name: "Series 0 3" })).toBeVisible();
  await expect(sheet.getByRole("heading", { name: es.dataCheck.rejected.title })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const pulls = () => server.calls.filter((c) => c === "GET /v1/sync/pull").length;
  const before = pulls();
  await page.getByRole("button", { name: es.dataCheck.refetch }).click();
  await expect.poll(pulls).toBeGreaterThan(before);
});

test("an admin invites from the profile", async ({ page }) => {
  const server = await fakeServers(page, { role: "ADMIN" });
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/profile");
  await page.getByRole("button", { name: es.people.invite }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(es.people.name).fill("Caro");
  await dialog.getByLabel(es.people.email).fill("caro@example.com");
  await dialog.getByRole("button", { name: es.people.send }).dblclick();
  await expect(page.getByText("Invitación enviada a caro@example.com.")).toBeVisible();
  expect(server.calls.filter((c) => c === "POST /v1/admin/users")).toHaveLength(1);
});

test("the password can be seen while typing, and the screen has a way back", async ({ page }) => {
  await page.goto("/app/sign-in");
  await page.getByLabel("Contraseña").fill("secreta");
  await page.getByRole("button", { name: es.account.showPassword }).click();
  await expect(page.getByLabel("Contraseña")).toHaveAttribute("type", "text");
  await page.getByRole("link", { name: "Volver a Hoy" }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("when syncing fails it says so, and one tap sends everything (REQ-SIGNIN-13)", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await expect.poll(() => server.calls).toContain("GET /v1/sync/pull");
  server.setDown(true);
  await createRoutineWithBench(page);
  await page.getByRole("link", { name: "Perfil" }).click();
  // Uno solo a la vista: en la barra lateral, o en Perfil donde no la hay.
  const button = page.getByRole("button", { name: /9 cambios sin sincronizar/ });
  await expect(button).toHaveCount(1);
  await expect(button).toContainText("reintentar", { timeout: 15_000 });
  // Al cambiar de pantalla el título tarda un instante en llegar.
  await expect(page).toHaveTitle(/./);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(server.operations.size).toBe(0);
  // En tablet va en la barra de arriba y cabe entero, aun con el texto más largo.
  const size = page.viewportSize()!;
  for (const width of [600, 744, 820]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(page.getByRole("navigation", { name: es.app.nav.label }).getByRole("button", { name: /Reintentar/ })).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize(size);
  server.setDown(false);
  await button.click();
  await expect.poll(() => server.operations.size).toBe(9);
  await page.getByRole("dialog").getByRole("button", { name: es.app.close }).click();
  await expect(page.getByRole("button", { name: /Todo sincronizado/ })).toBeVisible();
});

test("an admin adds to the catalog once, archives in two steps and takes a routine out (REQ-ACCOUNT-13)", async ({ page }) => {
  const server = await fakeServers(page, { role: "ADMIN" });
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.goto("/app/admin/catalog");
  const t = es.admin.catalog;
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: t.create }).click();
  await dialog.getByLabel("Nombre").fill("Remo Pendlay");
  await dialog.getByRole("button", { name: "Barra", exact: true }).click();
  await dialog.getByRole("button", { name: "Espalda", exact: true }).first().click();
  await dialog.getByRole("button", { name: t.create }).dblclick();
  await expect(page.getByText("Remo Pendlay ya está en el catálogo.")).toBeVisible();
  expect(server.calls.filter((c) => c === "POST /v1/admin/catalog/exercises")).toHaveLength(1);
  expect(server.edits).toEqual([expect.objectContaining({ name: "Remo Pendlay", loadDirection: "ADDED" }), expect.stringMatching(/^[0-9a-f-]{36}$/)]);

  await page.getByRole("searchbox").fill("press de banca con barra");
  await page.getByRole("button", { name: /^Press de banca con barra/ }).click();
  await dialog.getByRole("button", { name: t.archive, exact: true }).click();
  expect(server.calls.some((c) => c.endsWith("/archive"))).toBe(false);
  await dialog.getByRole("button", { name: t.archiveSure }).click();
  await expect(page.getByText("Press de banca con barra quedó archivado.")).toBeVisible();
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  await page.getByRole("link", { name: es.admin.tabs.routines }).click();
  await page.getByRole("button", { name: /Torso y pierna/ }).click();
  await dialog.getByRole("button", { name: es.admin.routines.unpublish }).click();
  await dialog.getByRole("button", { name: es.admin.routines.unpublishSure }).click();
  await expect(page.getByText("Torso y pierna ya no está en Comunidad.")).toBeVisible();
  expect(server.calls.filter((c) => c.endsWith("/unpublish"))).toHaveLength(1);
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test("birth date, weekly pace and the check-in are chosen in the profile", async ({ page }) => {
  const server = await fakeServers(page);
  await signIn(page);
  await expect(page).toHaveURL(/\/app$/);
  await createRoutineWithBench(page);
  await page.goto("/app/profile");
  const dialog = page.getByRole("dialog");
  await page.getByRole("button", { name: /^Edad/ }).click();
  await dialog.getByLabel(es.ownAccount.birth.field).fill("1998-03-14");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(/^\d+ años · 14 de marzo de 1998$/)).toBeVisible();
  expect(server.edits).toEqual([{ birthDate: "1998-03-14" }]);

  await page.getByRole("button", { name: /^Género/ }).click();
  await dialog.getByRole("button", { name: "Hombre" }).click();
  await expect(page.getByRole("button", { name: "Género Hombre" })).toBeVisible();
  await page.getByRole("button", { name: /^Ritmo por semana/ }).click();
  await expect(dialog.getByLabel(es.profile.pace.fields.cut)).toHaveValue("0,45");
  await dialog.getByLabel(es.profile.pace.fields.to).fill("0,1");
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(dialog.getByRole("alert")).toHaveText(es.profile.pace.bulkInvalid);
  await dialog.getByLabel(es.profile.pace.fields.to).fill("0,5");
  await page.waitForTimeout(500);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText("Bajar 0,45 kg por semana · Peso estable · Subir entre 0,2 y 0,5 kg por semana")).toBeVisible();

  const asks = page.getByRole("checkbox", { name: new RegExp(es.profile.checkIn.title) });
  await asks.click();
  await expect(asks).toBeChecked();
  await page.goto("/app");
  await page.getByText(es.today.checkIn.options.TIRED, { exact: true }).click();
  await expect(page.getByText(es.today.checkIn.tired)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: es.today.checkIn.options.TIRED })).toBeChecked();
});
