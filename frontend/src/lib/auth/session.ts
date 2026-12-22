// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { readAccount, saveAccount } from "./account";
import { AuthError, type AuthProvider, type Tokens } from "./provider";

/** Se renueva antes de vencer: una petición lenta no llega con el token muerto. */
const MARGIN_MS = 60_000;
type Locks = { request<R>(name: string, callback: () => Promise<R>): Promise<R> };
type Options = { provider: AuthProvider; locks: Locks; now?: () => number };

/** Los tokens de acceso viven solo en memoria (ADR-013). */
export function createSession({ provider, locks, now = Date.now }: Options) {
  let access: Pick<Tokens, "accessToken" | "expiresAt"> | null = null;
  const fresh = () => (access && access.expiresAt - MARGIN_MS > now() ? access.accessToken : null);

  async function expire(): Promise<void> {
    access = null;
    const account = await readAccount();
    if (account) await saveAccount({ ...account, refreshToken: null });
  }

  return {
    use(tokens: Tokens) { access = tokens; },
    /** El servidor lo rechazó: el próximo se pide de nuevo. */
    drop() { access = null; },
    expire,
    /** Token vigente, o `null` si hay que volver a iniciar sesión. Lanza OFFLINE si no se pudo preguntar. */
    async token(): Promise<string | null> {
      const current = fresh();
      if (current) return current;
      return locks.request("matias-refresh", async () => {
        const again = fresh();
        if (again) return again;
        // Se lee dentro del candado: otra pestaña pudo gastar el token anterior y guardar uno nuevo.
        const account = await readAccount();
        if (!account?.refreshToken) return null;
        try {
          const tokens = await provider.refresh(account.refreshToken);
          await saveAccount({ ...account, refreshToken: tokens.refreshToken });
          access = tokens;
          return tokens.accessToken;
        } catch (error) {
          if (!(error instanceof AuthError) || (error.code !== "SESSION_EXPIRED" && error.code !== "DISABLED")) throw error;
          await expire();
          return null;
        }
      });
    },
  };
}
export type Session = ReturnType<typeof createSession>;
