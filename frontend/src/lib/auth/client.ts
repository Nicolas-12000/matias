// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Schemas } from "@matias/api-client";
import { APP_VERSION, REQUEST_TIMEOUT_MS } from "@/lib/site";
import { createFetchTransport } from "@/lib/transport";
import { createCognitoProvider } from "./cognito";
import { AUTH_CONFIG, AuthError, type Tokens } from "./provider";
import { createSession } from "./session";

// Todo lo que habla con un servidor cuelga de aquí. Quien usa la app sin cuenta nunca carga este archivo.
export const provider = createCognitoProvider(AUTH_CONFIG);
export const session = createSession({ provider, locks: { request: async (name, run) => await navigator.locks.request(name, run) } });
export const transport = createFetchTransport({ baseUrl: AUTH_CONFIG.apiUrl, token: session.token, version: APP_VERSION });

export async function call(path: string, { accessToken }: Pick<Tokens, "accessToken">, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${AUTH_CONFIG.apiUrl}${path}`, {
      ...init, cache: "no-store", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), headers: { "Content-Type": "application/json", "X-Client-Version": APP_VERSION, Authorization: `Bearer ${accessToken}`, ...(init.headers as Record<string, string> | undefined) },
    });
  } catch {
    throw new AuthError("OFFLINE");
  }
  if (response.ok) return response;
  const { code, errorId } = (await response.json().catch(() => ({}))) as { code?: string; errorId?: string };
  if (response.status >= 500) throw new AuthError("OFFLINE", code, errorId);
  if (response.status === 429) throw new AuthError("TOO_MANY", code, errorId);
  throw new AuthError(code === "USER_DISABLED" ? "DISABLED" : "UNKNOWN", code, errorId);
}

export type Me = Schemas["Me"];
export const loadMe = async (tokens: Tokens): Promise<Me> => (await call("/v1/me", tokens)).json() as Promise<Me>;
export const acceptPolicy = async (tokens: Tokens, version: string): Promise<void> => {
  await call("/v1/me/consent", tokens, { method: "PUT", body: JSON.stringify({ version }) });
};
