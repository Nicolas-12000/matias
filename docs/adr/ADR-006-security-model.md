# ADR-006: Security model: identity, authorization, input, SQL and burst protection

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Health-related personal data (body weight, history) under Colombian Law 1581 of 2012, a public endpoint on a free tier, and a cost ceiling (ADR-002). Fewer exposed things means fewer things to attack.

## Decision

**Identity and authorization**
- OIDC with JWT validated locally (issuer, audience, expiry with 30 s tolerance, cached JWKS). Cognito in AWS; any OIDC issuer elsewhere (`MATIAS_ISSUER_URI`, `MATIAS_ROLES_CLAIM`, default `cognito:groups`).
- Roles `USER` and `ADMIN` come from the token, never stored. The owner's admin membership is created with Terraform; afterwards only an admin changes another person's role, and nobody changes their own. The admin never sees sessions, sets or body weight.
- `owner_id` always comes from the token (`sub` mapped to `identity_users.id`), never from the request. Every personal query filters by owner; public ones by `visibility = 'PUBLIC'`.
- Two layers: route roles in Spring Security (`/v1/admin/**`) and a domain policy in each use case.
- Sign-up is closed (see «Accounts are created by an admin» below). The user id is cached in memory per `sub` (must be forgotten when an account is deleted).

**Input**
- Strict schemas: unknown fields rejected, enums reject numbers, bounded JSON parser, 256 KB body, 100 operations per batch, pagination always bounded.
- SQL: always named parameters, never concatenation; every query is a `static final` constant (Semgrep breaks the build otherwise); dynamic fragments only from enum allow-lists; `LIKE` escaped; least-privilege database roles; SQL errors never reach the user.

**Request guard chain** (cheapest first; a failing request never reaches the next step)
1. Shape: method, `Content-Type` JSON for bodies (415), declared length within the limit (413), and a body that does not declare its length is refused (411).
2. Temporarily blocked key (429 `TEMPORARILY_BLOCKED`, `Retry-After`).
3. Load shedding: more than 8 requests in flight in the instance gives 503 `SERVICE_BUSY`.
4. `X-Client-Version` below the minimum gives 426 `CLIENT_UPDATE_REQUIRED`.
5. Token (401), then per-subject burst check, then content validation (422), then use case and database.

**Time limits.** Waiting for a connection and a query take at most 3 s and a transaction 5 s (9 s when the request also calls the identity provider), so slow work cannot pile up. The answer is 503 `SERVICE_UNAVAILABLE` and the app keeps the data and retries.

**Burst block, not usage limits.** There is no per-person quota or rate limit: people are never throttled. Only machine-like behaviour is cut: more than 20 requests in 10 s or 300 in 5 min from one key, or more than 30 responses of 401 or 404 in a minute from one IP. The key is the subject when there is a token (gym wifi is shared) and the IP when there is none. Escalation 1 min, 10 min, 1 h within an hour. Blocks live in memory and in `security_blocks` (refreshed at most every 30 s), always expire, and IPs are stored hashed. Never read `X-Forwarded-For`.

**Other**
- Every `/v1/*` response is `Cache-Control: no-store`. Generated URLs come from configuration, never from `Host`. The API is never a proxy (no SSRF).
- Secrets only in SSM, never in the repo (Gitleaks in pre-commit and CI). Actions pinned by SHA.
- Strict CSP on the web, no third-party scripts (ADR-007).

## Alternatives considered

- Per-user token bucket with route weights: rejected by the owner as hostile to normal use; the burst block plus the concurrency limit already protect the free tier.
- WAF and CloudFront from day one: ADR-002 explains when to add them.

## Consequences

- A shared exact counter across instances would cost database writes; blocks are shared, counters are per instance. The real ceiling is the concurrency limit (ADR-015).

## Password change and recovery are delegated to the identity provider

### Context

Users need to change their password. The API only validates tokens (see above); handling passwords there would add a sensitive surface, new code to audit and a bypass of the provider's rules (strength, history, lockout). The web must not depend on a vendor SDK (ADR-004).

### Decision

- The API has no password endpoint and never receives or stores a password.
- The web has a `PasswordChanger` port with three operations: change the password while signed in (current password, new password, access token); request a recovery code for an email; confirm the recovery with the code and a new password.
- Cognito adapter: plain HTTPS requests to the Cognito identity provider API: `ChangePassword` (authenticated with the user's access token) and `ForgotPassword` and `ConfirmForgotPassword` (public operations that need no authentication, verified in the Cognito developer guide). No AWS or Amplify SDK in the browser.
- Other providers (Keycloak and similar) get their own adapter or redirect to the provider's account page.
- The local mock OIDC issuer has no passwords: the action is hidden when no adapter is configured.
- The new password is sent only over TLS to the provider, never logged, never stored, and the form clears it after use. Errors from the provider are mapped to Spanish messages from `packages/i18n`; the raw provider text is never shown.
- **Recovery** (signed out): "Forgot my password" on the sign-in screen asks for the email, Cognito emails a code, the user enters code and new password. The screen always shows the same neutral message after asking, whether or not the account exists. In Terraform the app client sets `prevent_user_existence_errors` so Cognito does not reveal accounts either. The owner can also reset an account in the provider console.
- Email goes through the Cognito default sender (no SES, ADR-002). That sender has a limited daily volume, which is enough for 5 accounts; check the current quota before deploying. If it is ever exceeded the screen shows a generic "try again later" and the owner resets the account by hand.
- These calls go straight to Cognito, not through our API, so they cost no Lambda or database use. Cognito applies its own throttling to them.

### Alternatives considered

- A backend endpoint that calls the provider with an AWS SDK: puts a cloud SDK in the API and a password in transit through our code.
- Hosted UI redirect only: simple, but loses the in-app experience and does not work with the local mock.

### Consequences

- No password code to audit in the API; strength rules live in one place (the provider).
- The Cognito adapter depends on the shape of one public API call; cover it with a contract test against a mock when the web is built.
- Part of frontend phase F3 (account and sync). Recovery is also reachable offline-first: the app opens and works locally; only the reset itself needs a connection.

## Accounts are created by an admin; sign-up is closed

### Context

Two to five people use the app and the budget is USD 0.00 (ADR-002). Open sign-up has a cost (every registered person is an active user of the identity provider) and a risk (bots creating accounts and sending emails), with no benefit at that size.

### Decision

- Nobody creates their own account; the app has only "Iniciar sesión". An admin invites a person with email, display name and role; the API calls the provider's admin-create operation (Cognito `AdminCreateUser`) and the provider emails a temporary password with its default sender. On first sign-in the person replaces the password and then accepts the data policy; an admin never gives consent for someone else and never sees or sets a final password.
- Admin actions: resend the invitation, disable, re-enable, change the role, delete. Disabling signs the person out and stores `disabled_at`, so the request guard rejects still-valid tokens (`USER_DISABLED`) within the blocklist refresh period (30 s). An admin cannot act on their own account or remove the last admin. Every action is audited with the account ids of actor and target, never an email, and without health or training data.
- Account creation sits behind the `AccountProvisioning` port in the identity module's `api` package, with one implementation in v1.0 (`AdminInviteOnlyProvisioning`). `MATIAS_SIGNUP_MODE=ADMIN_ONLY` is the only valid value; any other fails startup. The user pool is created with admin-only creation, controlled by a Terraform variable with that default, and the web hides every sign-up element from the same setting. An ArchUnit rule allows only the identity module's infrastructure to call the provider's administration APIs.
- Self-service goes from the web to the provider with the person's own token, like the password operations below: change password, recover it with an emailed code (works while sign-up is closed), change email with verification sent to the new address (the old one keeps working until then). The API also lets a person change their display name and delete their account and data.

### Alternatives considered

- Open sign-up with email verification: costs active users and invites bots.
- Invitation codes redeemed in a sign-up form: keeps a public sign-up endpoint to defend for no gain.
- A custom email service (SES) for invitations: another service to keep inside the free tier; the default sender is enough here.
- The admin setting the password, or accepting the policy on someone's behalf: the admin would know a credential, and the law (Ley 1581 de 2012) needs the person's own authorization.

### Consequences

- The default email sender has a low daily limit shared by invitations and recovery codes; check the quota before the first deployment. If it is reached, an invitation fails with `INVITATION_DELIVERY_FAILED` and is resent later.
- Opening sign-up later needs a new ADR that settles cost (active users, bots, email limits) and a `SelfSignUpProvisioning` implementation of the same port; nothing else changes.
- Account state lives in the provider; the database keeps only `disabled_at`.
