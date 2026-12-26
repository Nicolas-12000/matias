// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Solo para desarrollo: la app con cuentas de prueba, sin AWS. Imita lo que se usa de Cognito con los tokens del
// emisor OIDC de docker compose y pasa /v1 a la API local. Uso: pnpm dev:accounts (docs/runbook.md).
import { spawn } from "node:child_process";
import { createServer, request as httpRequest } from "node:http";

const PORT = 4000;
const WEB = new Set(["http://localhost:3000", "http://127.0.0.1:3000", "http://127.0.0.1:4173"]);
const CODE = "123456";
const accounts = [
  { email: "ana@local.test", client: "matias-user", password: "local" },
  { email: "beto@local.test", client: "matias-user-2", password: "local" },
  { email: "admin@local.test", client: "matias-admin", password: "local" },
  // Puede todo y, tras `pnpm seed:demo`, ya trae historia.
  { email: "demo@local.test", client: "invited-admin", subject: "00000000-0000-7000-8000-00000000de40", password: "local" },
];

const read = async (stream) => { const parts = []; for await (const part of stream) parts.push(part); return Buffer.concat(parts); };
const send = (options, body) => new Promise((resolve, reject) => httpRequest({ host: "127.0.0.1", ...options }, resolve).on("error", reject).end(body));
const refused = (type, message = "") => Object.assign(new Error(type), { reply: { __type: type, message } });

async function tokensFor({ client, subject }) {
  // El emisor firma con el nombre por el que lo llaman, y la API solo acepta ese.
  const form = new URLSearchParams({ grant_type: "client_credentials", client_id: client, client_secret: "local", scope: "openid", ...(subject && { subject }) }).toString();
  const reply = await send({ port: 9000, path: "/default/token", method: "POST", headers: { Host: "oidc:9000", "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(form) } }, form);
  const { access_token: AccessToken, expires_in: ExpiresIn } = JSON.parse(await read(reply));
  return { AuthenticationResult: { AccessToken, ExpiresIn, RefreshToken: subject ?? client } };
}
const byEmail = (email) => accounts.find((a) => a.email === email?.trim().toLowerCase());
const byClient = (key) => accounts.find((a) => (a.subject ?? a.client) === key);
async function byToken(token) {
  const { sub } = JSON.parse(Buffer.from(token.split(".")[1], "base64url"));
  return byClient({ "user-local": "matias-user", "user-local-2": "matias-user-2", "admin-local": "matias-admin" }[sub] ?? sub);
}

/** Aquí no sale ningún correo: quien se invita entra con la contraseña temporal «local» y elige la suya. */
function welcome({ id, email, role }) {
  if (byEmail(email)) return;
  accounts.push({ email, subject: id, client: role === "ADMIN" ? "invited-admin" : "invited", password: "local", invited: true });
  console.log(`Cuenta invitada: ${email}. Contraseña temporal: local.`);
}

const operations = {
  async InitiateAuth({ AuthParameters: { USERNAME, PASSWORD } }) {
    const account = byEmail(USERNAME);
    if (!account || account.password !== PASSWORD) throw refused("NotAuthorizedException", "Incorrect username or password.");
    if (account.invited) return { ChallengeName: "NEW_PASSWORD_REQUIRED", Session: account.subject };
    return tokensFor(account);
  },
  RespondToAuthChallenge({ Session, ChallengeResponses: { NEW_PASSWORD } }) {
    const account = byClient(Session);
    if (!account) throw refused("NotAuthorizedException", "Invalid session.");
    account.password = NEW_PASSWORD;
    account.invited = false;
    return tokensFor(account);
  },
  GetTokensFromRefreshToken: ({ RefreshToken }) => tokensFor(byClient(RefreshToken)),
  RevokeToken: () => ({}),
  ForgotPassword: () => ({}),
  ConfirmForgotPassword({ Username, ConfirmationCode, Password }) {
    const account = byEmail(Username);
    if (!account || ConfirmationCode !== CODE) throw refused("CodeMismatchException");
    account.password = Password;
    return {};
  },
  async ChangePassword({ AccessToken, PreviousPassword, ProposedPassword }) {
    const account = await byToken(AccessToken);
    if (account.password !== PreviousPassword) throw refused("NotAuthorizedException", "Incorrect username or password.");
    account.password = ProposedPassword;
    return {};
  },
  async UpdateUserAttributes({ AccessToken, UserAttributes: [{ Value }] }) {
    if (byEmail(Value)) throw refused("AliasExistsException");
    (await byToken(AccessToken)).pendingEmail = Value.trim().toLowerCase();
    return {};
  },
  async VerifyUserAttribute({ AccessToken, Code }) {
    const account = await byToken(AccessToken);
    if (Code !== CODE || !account.pendingEmail) throw refused("CodeMismatchException");
    account.email = account.pendingEmail;
    return {};
  },
};

createServer(async (request, response) => {
  const origin = request.headers.origin;
  const cors = WEB.has(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": request.headers["access-control-request-headers"] ?? "", "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE", "Access-Control-Expose-Headers": "Retry-After", Vary: "Origin" } : {};
  if (request.method === "OPTIONS") return response.writeHead(204, cors).end();
  try {
    const body = await read(request);
    if (request.url.startsWith("/v1/")) {
      const headers = { ...request.headers, host: "localhost:8080", "content-length": body.length };
      delete headers.origin;
      const reply = await send({ port: 8080, path: request.url, method: request.method, headers }, body);
      response.writeHead(reply.statusCode, { ...reply.headers, ...cors });
      if (request.method === "POST" && request.url === "/v1/admin/users" && reply.statusCode === 201) {
        const invitation = await read(reply);
        welcome(JSON.parse(invitation));
        return response.end(invitation);
      }
      return reply.pipe(response);
    }
    const operation = operations[request.headers["x-amz-target"]?.split(".")[1]];
    if (!operation) return response.writeHead(404, cors).end();
    const reply = await operation(JSON.parse(body));
    response.writeHead(200, { ...cors, "Content-Type": "application/json" }).end(JSON.stringify(reply));
  } catch (error) {
    if (!error.reply) console.error(`dev-accounts: ${error.message}. ¿Está corriendo docker compose up?`);
    response.writeHead(error.reply ? 400 : 502, { ...cors, "Content-Type": "application/json" }).end(JSON.stringify(error.reply ?? {}));
  }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Cuentas de prueba en http://127.0.0.1:${PORT}: ${accounts.map((a) => a.email).join(", ")}. Contraseña: local. Código: ${CODE}.`);
  if (process.argv.includes("--gateway")) return;
  const url = `http://127.0.0.1:${PORT}`;
  spawn("pnpm", ["dev"], { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_API_URL: url, NEXT_PUBLIC_AUTH_URL: url, NEXT_PUBLIC_AUTH_CLIENT_ID: "local" } }).on("exit", (code) => process.exit(code ?? 0));
});
