// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Lo que la app necesita de quien guarda las contraseñas (ADR-013). Otro proveedor es otro adaptador. */
export type Tokens = { accessToken: string; expiresAt: number; refreshToken: string };
export type SignInResult = { kind: "tokens"; tokens: Tokens } | { kind: "newPassword"; session: string };
export type AuthProvider = {
  signIn(email: string, password: string): Promise<SignInResult>;
  setFirstPassword(email: string, password: string, session: string): Promise<Tokens>;
  requestRecovery(email: string): Promise<void>;
  recover(email: string, code: string, password: string): Promise<void>;
  refresh(refreshToken: string): Promise<Tokens>;
  revoke(refreshToken: string): Promise<void>;
  changePassword(accessToken: string, current: string, next: string): Promise<void>;
  /** El correo anterior sigue valiendo hasta confirmar el nuevo con el código (ADR-006). */
  requestEmailChange(accessToken: string, email: string): Promise<void>;
  confirmEmailChange(accessToken: string, code: string): Promise<void>;
};

export type AuthErrorCode = "WRONG_CREDENTIALS" | "DISABLED" | "INVITATION_EXPIRED" | "EMAIL_TAKEN" | "WEAK_PASSWORD" | "WRONG_CODE" | "SESSION_EXPIRED" | "TOO_MANY" | "OFFLINE" | "UNKNOWN";
export class AuthError extends Error {
  /** `api` es el código de error del servidor, cuando lo hubo: sirve para decir qué pasó (AGENTS.md §8). `errorId` es el de soporte. */
  constructor(readonly code: AuthErrorCode, readonly api?: string, readonly errorId?: string) { super(code); }
}

// Next reemplaza estas variables en el build: hay que nombrarlas enteras.
// Terraform la entrega con `/` al final, y así las rutas quedarían con dos.
const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const url = process.env.NEXT_PUBLIC_AUTH_URL ?? "";
const clientId = process.env.NEXT_PUBLIC_AUTH_CLIENT_ID ?? "";
export const AUTH_CONFIG = { apiUrl, url, clientId };
/** Sin proveedor configurado la app es solo la de sin cuenta: no se muestra nada de iniciar sesión. */
export const ACCOUNTS_ENABLED = Boolean(apiUrl && url && clientId);
/** Llave pública VAPID. Sin ella no se ofrece el aviso diario (REQ-PUSH-7). */
export const PUSH_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
