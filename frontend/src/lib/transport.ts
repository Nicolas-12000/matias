// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Transport, TransportResult } from "@matias/local-db";
import { REQUEST_TIMEOUT_MS } from "@/lib/site";

type Options = {
  baseUrl: string;
  /** Token vigente de la sesión; `null` si hay que volver a iniciar sesión. */
  token: () => string | null | Promise<string | null>;
  version: string;
  /** Un entrenador sincroniza la rutina de otra persona por otra ruta. */
  path?: string;
  fetcher?: typeof fetch;
};

/** Sync por HTTPS (AGENTS.md §7). Offline no es un error: red caída o 5xx se reintentan sin mostrar nada. */
export function createFetchTransport({ baseUrl, token, version, path: base = "/v1/sync", fetcher = fetch }: Options): Transport {
  async function call<T>(path: string, init: RequestInit, read: (body: unknown) => T): Promise<TransportResult<T>> {
    let response: Response;
    try {
      const jwt = await token();
      // Sin sesión el servidor solo podría responder 401: no se gasta la petición (REQ-SIGNIN-5).
      if (jwt === null) return { kind: "auth" };
      response = await fetcher(`${baseUrl}${path}`, {
        ...init,
        cache: "no-store",
        // Sin tope, una petición colgada retendría el candado y ningún otro intento saldría.
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { "Content-Type": "application/json", "X-Client-Version": version, Authorization: `Bearer ${jwt}` },
      });
    } catch {
      return { kind: "retry" };
    }
    if (response.ok) return { kind: "ok", body: read(await response.json()) };
    // 403: cuenta desactivada o política sin aceptar. Las dos se resuelven al volver a iniciar sesión.
    if (response.status === 401 || response.status === 403) return { kind: "auth" };
    if (response.status === 426) return { kind: "update" };
    if (response.status === 429 || response.status >= 500) {
      const seconds = Number(response.headers.get("Retry-After"));
      return Number.isFinite(seconds) && seconds > 0 ? { kind: "retry", retryAfterSeconds: seconds } : { kind: "retry" };
    }
    // Un 4xx inesperado es un error de código: reintentar no lo arregla y ocultarlo perdería la operación.
    throw new Error(`Unexpected response ${response.status} from ${path}`);
  }

  return {
    // `seq` es el orden de la cola en este dispositivo: el contrato no lo tiene y la API rechaza campos desconocidos.
    push: (operations) => call(`${base}/push`, { method: "POST", body: JSON.stringify({ operations }, (key, value: unknown) => (key === "seq" ? undefined : value)) }, (body) => (body as { results: never[] }).results),
    pull: (cursor) => call(`${base}/pull${cursor === null ? "" : `?cursor=${encodeURIComponent(cursor)}`}`, { method: "GET" }, (body) => body),
  };
}
