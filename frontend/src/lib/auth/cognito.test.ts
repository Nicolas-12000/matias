// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { describe, expect, it, vi } from "vitest";
import { createCognitoProvider } from "./cognito";

const RESULT = { AuthenticationResult: { AccessToken: "a", ExpiresIn: 3600, RefreshToken: "r2" } };
function make(status: number, body: unknown) {
  const fetcher = vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
  const provider = createCognitoProvider({ url: "https://auth.test", clientId: "web", fetcher: fetcher as unknown as typeof fetch, now: () => 0 });
  const sent = () => {
    const [, init] = fetcher.mock.calls[0] as unknown as [string, { headers: Record<string, string>; body: string }];
    return { target: init.headers["X-Amz-Target"], body: JSON.parse(init.body) as Record<string, unknown> };
  };
  return { provider, sent };
}
const failure = (type: string, message = "") => make(400, { __type: type, message }).provider;

describe("Cognito provider", () => {
  it("signs in with email and password", async () => {
    const { provider, sent } = make(200, RESULT);
    expect(await provider.signIn("a@b.co", "secret")).toEqual({ kind: "tokens", tokens: { accessToken: "a", expiresAt: 3_600_000, refreshToken: "r2" } });
    expect(sent()).toEqual({
      target: "AWSCognitoIdentityProviderService.InitiateAuth",
      body: { ClientId: "web", AuthFlow: "USER_PASSWORD_AUTH", AuthParameters: { USERNAME: "a@b.co", PASSWORD: "secret" } },
    });
  });

  it("asks for a new password on the first sign-in", async () => {
    expect(await make(200, { ChallengeName: "NEW_PASSWORD_REQUIRED", Session: "s" }).provider.signIn("a@b.co", "temp")).toEqual({ kind: "newPassword", session: "s" });
    const { provider, sent } = make(200, RESULT);
    await provider.setFirstPassword("a@b.co", "new", "s");
    expect(sent().body).toMatchObject({ ChallengeName: "NEW_PASSWORD_REQUIRED", Session: "s", ChallengeResponses: { USERNAME: "a@b.co", NEW_PASSWORD: "new" } });
  });

  it("refuses a challenge it does not know instead of letting the person in", async () => {
    await expect(make(200, { ChallengeName: "SOFTWARE_TOKEN_MFA", Session: "s" }).provider.signIn("a@b.co", "x")).rejects.toMatchObject({ code: "UNKNOWN" });
  });

  it("refreshes with the operation that rotates tokens", async () => {
    const { provider, sent } = make(200, RESULT);
    expect((await provider.refresh("r1")).refreshToken).toBe("r2");
    expect(sent()).toEqual({ target: "AWSCognitoIdentityProviderService.GetTokensFromRefreshToken", body: { ClientId: "web", RefreshToken: "r1" } });
  });

  it("says the same for an unknown email and a wrong password", async () => {
    await expect(failure("UserNotFoundException").signIn("a@b.co", "x")).rejects.toMatchObject({ code: "WRONG_CREDENTIALS" });
    await expect(failure("NotAuthorizedException", "Incorrect username or password.").signIn("a@b.co", "x")).rejects.toMatchObject({ code: "WRONG_CREDENTIALS" });
  });

  it("never tells whether an account exists when recovering", async () => {
    await expect(failure("UserNotFoundException").requestRecovery("a@b.co")).resolves.toBeUndefined();
    await expect(failure("InvalidParameterException").requestRecovery("a@b.co")).resolves.toBeUndefined();
    await expect(failure("LimitExceededException").requestRecovery("a@b.co")).rejects.toMatchObject({ code: "TOO_MANY" });
  });

  it.each([
    ["NotAuthorizedException", "User is disabled.", "DISABLED"],
    ["NotAuthorizedException", "Refresh Token has been revoked", "SESSION_EXPIRED"],
    ["RefreshTokenReuseException", "", "SESSION_EXPIRED"],
    ["ResourceNotFoundException", "", "UNKNOWN"],
  ])("maps a refresh refused with %s %s", async (type, message, code) => {
    await expect(failure(type, message).refresh("r1")).rejects.toMatchObject({ code });
  });

  it("treats a provider outage as offline, never as an expired session", async () => {
    await expect(make(503, {}).provider.refresh("r1")).rejects.toMatchObject({ code: "OFFLINE" });
  });
});
