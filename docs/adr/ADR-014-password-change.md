# ADR-014: Password change and recovery are delegated to the identity provider

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Users need to change their password. The API only validates tokens (ADR-007); handling passwords there would add a sensitive surface, new code to audit and a bypass of the provider's rules (strength, history, lockout). The web must not depend on a vendor SDK (ADR-008).

## Decision

- The API has no password endpoint and never receives or stores a password.
- The web has a `PasswordChanger` port with three operations: change the password while signed in (current password, new password, access token); request a recovery code for an email; confirm the recovery with the code and a new password.
- Cognito adapter: plain HTTPS requests to the Cognito identity provider API: `ChangePassword` (authenticated with the user's access token) and `ForgotPassword` and `ConfirmForgotPassword` (public operations that need no authentication, verified in the Cognito developer guide). No AWS or Amplify SDK in the browser.
- Other providers (Keycloak and similar) get their own adapter or redirect to the provider's account page.
- The local mock OIDC issuer has no passwords: the action is hidden when no adapter is configured.
- The new password is sent only over TLS to the provider, never logged, never stored, and the form clears it after use. Errors from the provider are mapped to Spanish messages from `packages/i18n`; the raw provider text is never shown.
- **Recovery** (signed out): "Forgot my password" on the sign-in screen asks for the email, Cognito emails a code, the user enters code and new password. The screen always shows the same neutral message after asking, whether or not the account exists. In Terraform the app client sets `prevent_user_existence_errors` so Cognito does not reveal accounts either. The owner can also reset an account in the provider console.
- Email goes through the Cognito default sender (no SES, ADR-002). That sender has a limited daily volume, which is enough for 5 accounts; check the current quota before deploying. If it is ever exceeded the screen shows a generic "try again later" and the owner resets the account by hand.
- These calls go straight to Cognito, not through our API, so they cost no Lambda or database use. Cognito applies its own throttling to them.

## Alternatives considered

- A backend endpoint that calls the provider with an AWS SDK: puts a cloud SDK in the API and a password in transit through our code.
- Hosted UI redirect only: simple, but loses the in-app experience and does not work with the local mock.

## Consequences

- No password code to audit in the API; strength rules live in one place (the provider).
- The Cognito adapter depends on the shape of one public API call; cover it with a contract test against a mock when the web is built.
- Part of frontend phase F3 (account and sync). Recovery is also reachable offline-first: the app opens and works locally; only the reset itself needs a connection.
