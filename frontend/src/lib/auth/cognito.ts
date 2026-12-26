// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { REQUEST_TIMEOUT_MS } from "@/lib/site";
import { AuthError, type AuthErrorCode, type AuthProvider, type Tokens } from "./provider";

type Options = { url: string; clientId: string; fetcher?: typeof fetch; now?: () => number };
type Result = { AccessToken?: string; ExpiresIn?: number; RefreshToken?: string };
type Reply = { AuthenticationResult?: Result; ChallengeName?: string; Session?: string };

const CODES: Record<string, AuthErrorCode> = {
  UserNotFoundException: "WRONG_CREDENTIALS",
  InvalidPasswordException: "WEAK_PASSWORD",
  PasswordHistoryPolicyViolationException: "WEAK_PASSWORD",
  AliasExistsException: "EMAIL_TAKEN",
  CodeMismatchException: "WRONG_CODE",
  ExpiredCodeException: "WRONG_CODE",
  RefreshTokenReuseException: "SESSION_EXPIRED",
  LimitExceededException: "TOO_MANY",
  TooManyRequestsException: "TOO_MANY",
  TooManyFailedAttemptsException: "TOO_MANY",
};

/** Cognito usa la misma excepción para varios casos; el texto solo afina, y ante la duda se responde lo neutro. */
function codeOf(type: string, message: string, fallback: AuthErrorCode): AuthErrorCode {
  if (type !== "NotAuthorizedException") return CODES[type] ?? "UNKNOWN";
  if (/disabled/i.test(message)) return "DISABLED";
  if (/temporary password/i.test(message)) return "INVITATION_EXPIRED";
  return /attempts exceeded/i.test(message) ? "TOO_MANY" : fallback;
}

/** Cognito por HTTPS, sin SDK (ADR-006). La contraseña viaja directo al proveedor: nuestra API nunca la ve. */
export function createCognitoProvider({ url, clientId, fetcher = fetch, now = Date.now }: Options): AuthProvider {
  async function call(operation: string, body: Record<string, unknown>, notAuthorized: AuthErrorCode = "WRONG_CREDENTIALS"): Promise<Reply> {
    let response: Response;
    try {
      response = await fetcher(url, {
        method: "POST", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/x-amz-json-1.1", "X-Amz-Target": `AWSCognitoIdentityProviderService.${operation}` },
        // Lo que se hace con la sesión abierta va con el token de la persona, sin el cliente.
        body: JSON.stringify("AccessToken" in body ? body : { ClientId: clientId, ...body }),
      });
    } catch {
      throw new AuthError("OFFLINE");
    }
    // Una caída del proveedor no es una sesión vencida: se reintenta después.
    if (response.status >= 500) throw new AuthError("OFFLINE");
    const reply = (await response.json().catch(() => ({}))) as Reply & { __type?: string; message?: string };
    if (response.ok) return reply;
    throw new AuthError(codeOf((reply.__type ?? "").split("#").at(-1)!, reply.message ?? "", notAuthorized));
  }

  const tokensOf = ({ AuthenticationResult: r }: Reply, previous?: string): Tokens => {
    const refreshToken = r?.RefreshToken ?? previous;
    if (!r?.AccessToken || !r.ExpiresIn || !refreshToken) throw new AuthError("UNKNOWN");
    return { accessToken: r.AccessToken, expiresAt: now() + r.ExpiresIn * 1000, refreshToken };
  };

  return {
    async signIn(email, password) {
      const reply = await call("InitiateAuth", { AuthFlow: "USER_PASSWORD_AUTH", AuthParameters: { USERNAME: email, PASSWORD: password } });
      if (reply.ChallengeName === "NEW_PASSWORD_REQUIRED" && reply.Session) return { kind: "newPassword", session: reply.Session };
      return { kind: "tokens", tokens: tokensOf(reply) };
    },
    setFirstPassword: async (email, password, session) =>
      tokensOf(await call("RespondToAuthChallenge", { ChallengeName: "NEW_PASSWORD_REQUIRED", Session: session, ChallengeResponses: { USERNAME: email, NEW_PASSWORD: password } }, "SESSION_EXPIRED")),
    async requestRecovery(email) {
      try {
        await call("ForgotPassword", { Username: email });
      } catch (error) {
        // La respuesta es la misma exista o no la cuenta (REQ-SIGNIN-2); solo se dice lo que no la delata.
        if (error instanceof AuthError && (error.code === "OFFLINE" || error.code === "TOO_MANY")) throw error;
      }
    },
    async recover(email, code, password) {
      await call("ConfirmForgotPassword", { Username: email, ConfirmationCode: code, Password: password }, "WRONG_CODE");
    },
    refresh: async (refreshToken) => tokensOf(await call("GetTokensFromRefreshToken", { RefreshToken: refreshToken }, "SESSION_EXPIRED"), refreshToken),
    async revoke(refreshToken) {
      await call("RevokeToken", { Token: refreshToken });
    },
    async changePassword(AccessToken, PreviousPassword, ProposedPassword) {
      await call("ChangePassword", { AccessToken, PreviousPassword, ProposedPassword });
    },
    async requestEmailChange(AccessToken, email) {
      await call("UpdateUserAttributes", { AccessToken, UserAttributes: [{ Name: "email", Value: email }] }, "SESSION_EXPIRED");
    },
    async confirmEmailChange(AccessToken, Code) {
      await call("VerifyUserAttribute", { AccessToken, AttributeName: "email", Code }, "SESSION_EXPIRED");
    },
  };
}
