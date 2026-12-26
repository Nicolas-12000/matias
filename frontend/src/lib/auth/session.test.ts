// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { beforeEach, describe, expect, it, vi } from "vitest";
import { forgetAccount, readAccount, saveAccount } from "./account";
import { AuthError, type AuthProvider } from "./provider";
import { createSession } from "./session";

const account = { userId: "u1", email: "a@b.co", displayName: "Ana", role: "USER" as const, refreshToken: "r1" };
/** Un candado de verdad: el segundo espera al primero, como en el navegador. */
function lockManager() {
  let last: Promise<unknown> = Promise.resolve();
  return { request: <R>(_: string, run: () => Promise<R>) => { const next = last.then(run, run); last = next.catch(() => undefined); return next; } };
}
const make = (refresh: AuthProvider["refresh"], locks = lockManager()) => createSession({ provider: { refresh } as AuthProvider, locks, now: () => 0 });

beforeEach(async () => { await forgetAccount(); await saveAccount(account); });

describe("session", () => {
  it("refreshes once, stores the rotated token and reuses the access token", async () => {
    const refresh = vi.fn(async () => ({ accessToken: "a", expiresAt: 3_600_000, refreshToken: "r2" }));
    const session = make(refresh);
    expect(await Promise.all([session.token(), session.token()])).toEqual(["a", "a"]);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect((await readAccount())?.refreshToken).toBe("r2");
  });

  it("lets a second tab use the token the first one saved", async () => {
    const spent: string[] = [];
    const refresh = async (token: string) => { spent.push(token); return { accessToken: `a${spent.length}`, expiresAt: 3_600_000, refreshToken: `r${spent.length + 1}` }; };
    const locks = lockManager();
    await Promise.all([make(refresh, locks).token(), make(refresh, locks).token()]);
    expect(spent).toEqual(["r1", "r2"]);
  });

  it("keeps the account but asks to sign in again when the session ended", async () => {
    const session = make(async () => { throw new AuthError("SESSION_EXPIRED"); });
    expect(await session.token()).toBeNull();
    expect(await readAccount()).toMatchObject({ userId: "u1", refreshToken: null });
  });

  it("keeps the session when there is no connection", async () => {
    const session = make(async () => { throw new AuthError("OFFLINE"); });
    await expect(session.token()).rejects.toMatchObject({ code: "OFFLINE" });
    expect((await readAccount())?.refreshToken).toBe("r1");
  });
});
