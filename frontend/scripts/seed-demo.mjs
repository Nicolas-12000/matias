// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Solo para desarrollo: llena demo@local.test con una rutina y ocho semanas de entrenos, por la misma puerta que usa la app.
// Con `pnpm dev:accounts` corriendo: `pnpm seed:demo`. Repetirlo el mismo día no duplica nada (docs/runbook.md).
import { createHash } from "node:crypto";

const GATEWAY = "http://127.0.0.1:4000";
const WEEKS = 8;
const DAY_MS = 86_400_000;
const now = new Date();
// Llaves fijas por nombre: la misma serie siempre es la misma fila.
const id = (name) => createHash("sha256").update(`demo:${name}`).digest("hex").replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, "$1-$2-7$3-8$4-$5");
const day = (at) => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;

async function call(path, { token, target, method = "GET", body } = {}) {
  const response = await fetch(GATEWAY + path, {
    method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }), ...(target && { "X-Amz-Target": `AWSCognitoIdentityProviderService.${target}` }) },
  });
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
  return response.status === 204 ? null : response.json();
}

// [ejercicio, series, mínimo, máximo, peso inicial, salto cada dos semanas]. Con salto 0 se estanca, para ver esos avisos.
const PLAN = {
  1: ["Upper A", [["Press de banca con barra", 4, 6, 10, 60, 5], ["Remo con barra", 4, 6, 10, 50, 5], ["Press de hombros con mancuernas", 3, 8, 12, 16, 2], ["Jalón al pecho", 3, 8, 12, 45, 0], ["Extensión de tríceps en polea", 3, 10, 15, 20, 2.5]]],
  2: ["Lower A", [["Sentadilla con barra", 4, 6, 10, 80, 5], ["Peso muerto rumano", 3, 8, 12, 70, 5], ["Extensión de piernas", 3, 10, 15, 40, 5], ["Elevación de talones de pie", 3, 10, 15, 60, 5]]],
  4: ["Upper B", [["Press inclinado con mancuernas", 4, 8, 12, 22, 2], ["Remo en polea baja", 4, 8, 12, 50, 5], ["Elevaciones laterales", 3, 12, 15, 8, 0], ["Curl con barra", 3, 8, 12, 25, 2.5]]],
  5: ["Lower B", [["Prensa de piernas", 4, 8, 12, 120, 10], ["Hip thrust con barra", 3, 8, 12, 80, 10], ["Curl femoral tumbado", 3, 10, 15, 30, 5], ["Elevación de talones sentado", 3, 10, 15, 40, 5]]],
};

const { AuthenticationResult: { AccessToken: token } } = await call("/", { method: "POST", target: "InitiateAuth", body: { AuthFlow: "USER_PASSWORD_AUTH", ClientId: "local", AuthParameters: { USERNAME: "demo@local.test", PASSWORD: "local" } } });
const me = await call("/v1/me", { token });
await call("/v1/me/consent", { token, method: "PUT", body: { version: process.env.MATIAS_CONSENT_VERSION ?? "2026-12" } });
const catalog = new Map();
for (let cursor = "", more = true; more;) {
  const page = await call(`/v1/sync/pull${cursor && `?cursor=${encodeURIComponent(cursor)}`}`, { token });
  for (const change of page.changes) if (change.entity === "globalExercise" && change.data) catalog.set(change.data.name, change.id);
  more = page.hasMore && page.nextCursor !== cursor;
  cursor = page.nextCursor;
}

const operations = [];
const put = (entity, name, payload, entityId = id(`${entity}:${name}`)) => operations.push({ opId: id(`op:${entity}:${name}:${day(now)}`), entity, action: "UPSERT", entityId, clientUpdatedAt: now.toISOString(), payload });
const started = new Date(now - WEEKS * 7 * DAY_MS);

put("routine", "main", { name: "Upper / Lower", visibility: "PRIVATE", isActive: true, startedOn: day(started).slice(0, 7) });
for (let n = 1; n <= 7; n += 1) {
  const [title, exercises] = PLAN[n] ?? [null, []];
  put("routineDay", n, { routineId: id("routine:main"), dayOfWeek: n, kind: title ? "WORKOUT" : "REST", title });
  exercises.forEach(([name, sets, repMin, repMax], position) => {
    if (!catalog.has(name)) throw new Error(`No está en el catálogo: ${name}`);
    put("routineExercise", `${n}:${name}`, { routineDayId: id(`routineDay:${n}`), exerciseId: catalog.get(name), position, sets, repMin, repMax, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: true, warmupSets: null, note: position === 0 ? "Pausa abajo y sube fuerte" : null });
  });
}
put("profileSettings", "own", { sex: null, level: null, trainingSince: `${now.getFullYear() - 2}-01`, cutKg: null, maintainKg: null, bulkFromKg: null, bulkToKg: null }, me.id);
put("bodyPhase", "bulk", { phase: "BULK", startedOn: day(started), endedOn: null });
put("weightGoal", "goal", { targetKg: 78 }, me.id);

for (let ago = WEEKS * 7; ago >= 1; ago -= 1) {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 6, 10);
  const date = day(at);
  const week = WEEKS - Math.ceil(ago / 7);
  if (at.getDay() === 1) put("bodyWeightEntry", date, { localDate: date, weightKg: Math.round((74 + week * 0.25) * 10) / 10 });
  const plan = PLAN[at.getDay()];
  if (!plan) continue;
  const minute = (n) => new Date(at.getTime() + n * 60_000).toISOString();
  let done = 0;
  for (const [name, sets, repMin, repMax, base, jump] of plan[1]) {
    for (let n = 1; n <= sets; n += 1) {
      // Semana par: peso nuevo y reps que caen con la fatiga. Semana impar: llega al techo y toca subir.
      const reps = jump > 0 && week % 2 === 1 ? repMax : Math.max(repMin, repMax - 1 - n);
      done += 1;
      put("setEntry", `${date}:${name}:${n}`, { sessionId: id(`workoutSession:${date}`), exerciseId: catalog.get(name), setNumber: n, side: null, weight: base + Math.floor(week / 2) * jump, unit: "KG", reps, durationSeconds: null, performedAt: minute(done * 3), isWarmup: false });
    }
  }
  // Antes que sus series: el servidor las recibe en orden.
  operations.splice(operations.length - done, 0, { opId: id(`op:workoutSession:${date}:${day(now)}`), entity: "workoutSession", action: "UPSERT", entityId: id(`workoutSession:${date}`), clientUpdatedAt: now.toISOString(), payload: { routineDayId: id(`routineDay:${at.getDay()}`), localDate: date, startedAt: minute(0), finishedAt: minute(done * 3 + 2), gymId: null, status: "COMPLETED", incompleteReason: null } });
}

const rejected = [];
for (let i = 0; i < operations.length; i += 100) {
  const { results } = await call("/v1/sync/push", { token, method: "POST", body: { operations: operations.slice(i, i + 100) } });
  rejected.push(...results.filter((r) => r.status !== "APPLIED"));
}
if (rejected.length > 0) throw new Error(`${rejected.length} rechazadas: ${JSON.stringify(rejected.slice(0, 3))}`);
console.log(`Listo: ${operations.length} cambios en demo@local.test. Contraseña: local.`);
