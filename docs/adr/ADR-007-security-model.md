# ADR-007: Security model: identity, authorization, input, SQL and burst protection

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Health-related personal data (body weight, history) under Colombian Law 1581 of 2012, a public endpoint on a free tier, and a cost ceiling (ADR-002). Fewer exposed things means fewer things to attack.

## Decision

**Identity and authorization**
- OIDC with JWT validated locally (issuer, audience, expiry with 30 s tolerance, cached JWKS). Cognito in AWS; any OIDC issuer elsewhere (`MATIAS_ISSUER_URI`, `MATIAS_ROLES_CLAIM`, default `cognito:groups`).
- Roles `USER` and `ADMIN` come from the token, never stored. The admin group is assigned only with Terraform; no endpoint makes anyone admin. The admin never sees sessions, sets or body weight.
- `owner_id` always comes from the token (`sub` mapped to `identity_users.id`), never from the request. Every personal query filters by owner; public ones by `visibility = 'PUBLIC'`.
- Two layers: route roles in Spring Security (`/v1/admin/**`) and a domain policy in each use case.
- Sign-up is closed; the admin creates accounts. The application also caps accounts at 5 (`matias.limits.max-users`). The user id is cached in memory per `sub` (must be forgotten when an account is deleted).

**Input**
- Strict schemas: unknown fields rejected, enums reject numbers, bounded JSON parser, 256 KB body, 100 operations per batch, pagination always bounded.
- SQL: always named parameters, never concatenation; every query is a `static final` constant (Semgrep breaks the build otherwise); dynamic fragments only from enum allow-lists; `LIKE` escaped; least-privilege database roles; SQL errors never reach the user.

**Request guard chain** (cheapest first; a failing request never reaches the next step)
1. Shape: method, `Content-Type` JSON for bodies (415), declared length within the limit (413).
2. Temporarily blocked key (429 `TEMPORARILY_BLOCKED`, `Retry-After`).
3. Load shedding: more than 8 requests in flight in the instance gives 503 `SERVICE_BUSY`.
4. `X-Client-Version` below the minimum gives 426 `CLIENT_UPDATE_REQUIRED`.
5. Token (401), then per-subject burst check, then content validation (422), then use case and database.

**Burst block, not usage limits.** There is no per-person quota or rate limit: people are never throttled. Only machine-like behaviour is cut: more than 20 requests in 10 s or 300 in 5 min from one key, or more than 30 responses of 401 or 404 in a minute from one IP. The key is the subject when there is a token (gym wifi is shared) and the IP when there is none. Escalation 1 min, 10 min, 1 h within an hour. Blocks live in memory and in `security_blocks` (refreshed at most every 30 s), always expire, and IPs are stored hashed. Never read `X-Forwarded-For`.

**Other**
- Every `/v1/*` response is `Cache-Control: no-store`. Generated URLs come from configuration, never from `Host`. The API is never a proxy (no SSRF).
- Secrets only in SSM, never in the repo (Gitleaks in pre-commit and CI). Actions pinned by SHA.
- Strict CSP on the web, no third-party scripts (ADR-009).

## Alternatives considered

- Per-user token bucket with route weights: rejected by the owner as hostile to normal use; the burst block plus reserved concurrency already protect the free tier.
- WAF and CloudFront from day one: ADR-002 explains when to add them.

## Consequences

- A shared exact counter across instances would cost database writes; blocks are shared, counters are per instance. The real ceiling is reserved concurrency.
- Not yet built: the third-strike global sign-out and owner alert, `Server-Timing`, and the daily cleanup of expired blocks (backend plan B6 to B8).
