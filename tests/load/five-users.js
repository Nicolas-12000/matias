// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Prueba de carga de AGENTS.md §10.1: 5 usuarios haciendo una sesión al mismo tiempo, más un cliente
// abusivo. Uso: k6 run tests/load/five-users.js  (con `docker compose up`).
// Variables: API_URL (http://localhost:8080), OIDC_URL (http://oidc:9000/default),
//            EXPECT_BLOCK=true exige que el cliente abusivo sea expulsado (429).
import http from "k6/http";
import { check, sleep } from "k6";
import { Counter } from "k6/metrics";
import exec from "k6/execution";
import { uuidv4 } from "https://jslib.k6.io/k6-utils/1.4.0/index.js";

const API = __ENV.API_URL || "http://localhost:8080";
const OIDC = __ENV.OIDC_URL || "http://oidc:9000/default";
const EXPECT_BLOCK = __ENV.EXPECT_BLOCK === "true";
const abuserBlocked = new Counter("abuser_blocked");

export const options = {
  scenarios: {
    sessions: { executor: "per-vu-iterations", exec: "session", vus: 5, iterations: 1, maxDuration: "2m" },
    abuser: { executor: "constant-arrival-rate", exec: "abuse", rate: 200, timeUnit: "1m", duration: "1m", preAllocatedVUs: 2 },
  },
  thresholds: {
    // Ningún usuario normal recibe 429 y el p95 caliente queda bajo 300 ms.
    "http_req_failed{scenario:sessions}": ["rate==0"],
    "http_req_duration{scenario:sessions}": ["p(95)<300"],
    "checks{scenario:sessions}": ["rate==1"],
    ...(EXPECT_BLOCK ? { abuser_blocked: ["count>0"] } : {}),
  },
};

function token(client) {
  const res = http.post(`${OIDC}/token`, { grant_type: "client_credentials", client_id: client, client_secret: "x", scope: "openid" });
  return res.json("access_token");
}

export function setup() {
  const tokens = {};
  for (let i = 1; i <= 5; i++) tokens[`load-${i}`] = token(`load-${i}`);
  tokens["load-abuser"] = token("load-abuser");
  // El umbral de p95 es con la instancia caliente (AGENTS.md §10.1). Lo de setup() no entra en él.
  // Cinco cuentas aparte, 10 peticiones cada una: bajo el límite de ráfaga de 20 en 10 s.
  for (let i = 1; i <= 5; i++) {
    const headers = openApp(token(`load-warmup-${i}`));
    for (let day = 1; day <= 8; day++) pushWeight(headers, `2026-11-0${day}`);
  }
  return tokens;
}

function pushWeight(headers, day) {
  const body = JSON.stringify({
    operations: [{
      opId: uuidv4(), entity: "bodyWeightEntry", action: "UPSERT", entityId: uuidv4(),
      clientUpdatedAt: new Date().toISOString(), payload: { localDate: day, weightKg: 75.5 },
    }],
  });
  return http.post(`${API}/v1/sync/push`, body, { headers });
}

function openApp(accessToken) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` };
  const me = http.get(`${API}/v1/me`, { headers });
  check(me, { "me 200": (r) => r.status === 200 });
  // Primera vez: la persona acepta la política vigente (REQ-CONSENT).
  const consent = me.json("consent");
  if (consent && !consent.accepted) {
    http.put(`${API}/v1/me/consent`, JSON.stringify({ version: consent.requiredVersion }), { headers });
  }
  return headers;
}

// Una sesión de gym: abrir la app y registrar varias veces con unos segundos entre cada una.
export function session(tokens) {
  const headers = openApp(tokens[`load-${exec.scenario.iterationInTest + 1}`]);
  for (let i = 0; i < 10; i++) {
    const day = `2026-11-${String(i + 1).padStart(2, "0")}`;
    check(pushWeight(headers, day), { "push 200": (r) => r.status === 200 });
    sleep(1);
  }
}

export function abuse(tokens) {
  const headers = { "Content-Type": "application/json", Authorization: `Bearer ${tokens["load-abuser"]}` };
  const res = pushWeight(headers, "2026-10-01");
  if (res.status === 429) abuserBlocked.add(1);
}
