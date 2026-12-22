# ADR-013: Web sign-in and session storage

- **Status:** accepted in direction (long session, sign-in inside the app); the one-year value is a proposal
- **Date:** 2026-12-21
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Earlier decisions do not fit together:

- ADR-006 rejects a redirect-only hosted page and wants password change and recovery inside the app, without a vendor SDK.
- The portability rules ask for a generic OIDC client with PKCE, which redirects to the provider's page.
- ADR-007 forbids tokens in `localStorage` or IndexedDB and left open how a session survives a restart.

The idea so far was to keep tokens in memory and sign in silently when online. With Cognito that relies on the managed login cookie, which [lasts one hour and cannot be extended](https://docs.aws.amazon.com/cognito/latest/developerguide/cognito-user-pools-managed-login.html). People would have to type their password at almost every workout.

## Decision

- **Sign-in happens inside the app**, behind an `AuthProvider` port: sign in, set the first password, recover the password, refresh, sign out. The Cognito adapter uses plain HTTPS calls, like the operations in ADR-006. Another provider gets its own adapter.
- **Access and ID tokens stay in memory.** Only the refresh token is stored on the device, in IndexedDB. This is the one exception to the ADR-007 rule.
- **[Refresh token rotation](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html) is enabled**, so each refresh invalidates the previous token. Rotation does not extend the window, so its length decides how often the password is typed.
- **The session is long, not endless.** The owner wants people to stay signed in while they use the app. Cognito has no sliding session; a refresh token lasts between 60 minutes and 10 years. Proposed value: **one year**, one Terraform variable. A lost phone is handled by revoking, not by a short expiry: disabling an account signs it out everywhere (ADR-006).
- Refreshing runs under its own Web Lock and reads the stored token again once it holds it, so two tabs never spend the same token. It is not the sync lock: a sync asks for a token while it holds that one. With rotation, Cognito only refreshes through [`GetTokensFromRefreshToken`](https://docs.aws.amazon.com/cognito-user-identity-pools/latest/APIReference/API_GetTokensFromRefreshToken.html); a grace period of up to 60 seconds covers an answer lost on the way.
- Signing out revokes the token and deletes the local database, after the existing warning about pending changes.
- An expired session never blocks training: the app keeps logging locally and asks to sign in only to sync.
- Locally, a development adapter gets tokens from the mock issuer, which has no passwords.

## Alternatives considered

- **Tokens only in memory with a redirect.** Safest against script injection, but the one-hour cookie makes it a password prompt per workout.
- **A backend that keeps the refresh token in an `HttpOnly` cookie.** Scripts cannot read it, but the API would handle credentials, and the web and the API would need to share a site.
- **Hosted page with PKCE plus a stored refresh token.** Same storage risk, and the sign-in screen is no longer ours.
- **Ten years of validity.** Closest to "forever", but a stolen token that nobody notices would work for ten years.

## Consequences

- A script injected into the page could read the refresh token. The strict CSP without inline or third-party scripts (ADR-010), rotation and revocation reduce that risk; they do not remove it.
- The password goes through our page on its way to the provider. It is never stored or logged.
- The adapter depends on the provider's public API shape and needs contract tests against a mock.
- The real adapter can only be tested end to end once the user pool exists.
