// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { OutboxOperation } from "@matias/local-db";
import { describe, expect, it, vi } from "vitest";
import { createFetchTransport } from "./transport";

const reply = (status: number, body: unknown = {}, headers: Record<string, string> = {}) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers }));
const make = (fetcher: typeof fetch) => createFetchTransport({ baseUrl: "https://api.test", token: () => "jwt", version: "0.1.0", fetcher });
const op = { opId: "a", entity: "setEntry", action: "UPSERT", entityId: "b", clientUpdatedAt: "2026-01-01T00:00:00Z", payload: {} } as OutboxOperation;

describe("fetch transport", () => {
  it("sends the token and the client version, and returns the results", async () => {
    const fetcher = vi.fn(() => reply(200, { results: [{ opId: "a", status: "APPLIED" }] }));
    const result = await make(fetcher as unknown as typeof fetch).push([{ ...op, seq: 7 }]);
    expect(result).toEqual({ kind: "ok", body: [{ opId: "a", status: "APPLIED" }] });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.test/v1/sync/push");
    // La API rechaza el lote entero por un campo que el contrato no tiene.
    expect(JSON.parse(init.body as string)).toEqual({ operations: [op] });
    expect(init.headers).toMatchObject({ Authorization: "Bearer jwt", "X-Client-Version": "0.1.0" });
  });

  it("gives up on a request nobody answers", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    const hanging = ((_: string, { signal }: RequestInit) => new Promise((_resolve, reject) => { if (signal!.aborted) reject(signal!.reason as Error); })) as unknown as typeof fetch;
    expect(await make(hanging).pull(null)).toEqual({ kind: "retry" });
    vi.restoreAllMocks();
  });

  it("asks for the next page from the cursor", async () => {
    const fetcher = vi.fn(() => reply(200, { changes: [] }));
    await make(fetcher as unknown as typeof fetch).pull("c 1");
    expect((fetcher.mock.calls[0] as unknown as [string])[0]).toBe("https://api.test/v1/sync/pull?cursor=c%201");
  });

  it.each([
    [401, { kind: "auth" }],
    [403, { kind: "auth" }],
    [426, { kind: "update" }],
    [429, { kind: "retry", retryAfterSeconds: 30 }],
    [503, { kind: "retry", retryAfterSeconds: 30 }],
    [500, { kind: "retry", retryAfterSeconds: 30 }],
  ])("maps %i", async (status, expected) => {
    const result = await make((() => reply(status, {}, { "Retry-After": "30" })) as unknown as typeof fetch).push([op]);
    expect(result).toEqual(expected);
  });

  it("sends nothing without a session", async () => {
    const fetcher = vi.fn();
    const transport = createFetchTransport({ baseUrl: "https://api.test", token: () => null, version: "0.1.0", fetcher });
    expect(await transport.push([op])).toEqual({ kind: "auth" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("retries without a delay when there is no Retry-After", async () => {
    expect(await make((() => reply(503)) as unknown as typeof fetch).pull(null)).toEqual({ kind: "retry" });
  });

  it("treats a network failure as offline, not as an error", async () => {
    const result = await make((() => Promise.reject(new TypeError("Failed to fetch"))) as unknown as typeof fetch).push([op]);
    expect(result).toEqual({ kind: "retry" });
  });

  it("rejects an unexpected 4xx instead of retrying forever", async () => {
    await expect(make((() => reply(422)) as unknown as typeof fetch).push([op])).rejects.toThrow("422");
  });
});
