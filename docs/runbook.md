# Runbook

What exists today is the local environment. The AWS side (Terraform, Lambda, guardian) is not built yet.

## Run everything locally (no AWS)
1. `cp .env.example .env` and set the database password (never commit `.env`).
2. `docker compose up -d --build` starts PostgreSQL, a mock OIDC issuer (`oidc:9000`) and the API (`localhost:8080`).
3. Get a token: `infra/local/token.sh matias-user` (or `matias-admin` for the admin group). Call the API with `Authorization: Bearer <token>`.
4. Health check: `GET /v1/health` (public).

## Test and verify
- API: `cd api && ./mvnw verify` (needs Docker for Testcontainers). Includes Spotless, architecture rules, contract alignment, query plans and the error-catalog test.
- Regenerate the error catalog after changing `ErrorCode`: `./mvnw verify -Dcatalog.update=true`.
- Load test (k6, five users plus an abusive client): `docker run --rm --network host --add-host oidc:127.0.0.1 -e EXPECT_BLOCK=true -v $PWD/tests/load:/s grafana/k6 run /s/five-users.js`.
- Fuzzing: run Schemathesis against `contracts/openapi.yaml` with `--config-file tests/fuzz/schemathesis.toml`, from a temporary directory so no cache folders land in the repo. Scanners fire bursts, so start the API with `MATIAS_PROFILE=scan`. Compose defaults to `dev` (burst thresholds 10 times higher); production and the k6 run use `prod`, the real thresholds.

## Configuration (environment variables)
| Variable | Meaning | Default |
| --- | --- | --- |
| `MATIAS_DB_URL`, `MATIAS_DB_USER`, `MATIAS_DB_PASSWORD` | Database | local Postgres, password required |
| `MATIAS_ISSUER_URI` | OIDC issuer | local mock |
| `MATIAS_ROLES_CLAIM` | Claim with the roles | `cognito:groups` |
| `MATIAS_ALLOWED_ORIGIN` | Web origin for CORS (empty = no CORS) | empty |
| `MATIAS_MIN_CLIENT_VERSION` | Oldest web version accepted (older gets 426) | `0.0.0` |
| `MATIAS_MAX_USERS` | Account cap | `5` |

## Operating notes
- A blocked client (429 `TEMPORARILY_BLOCKED`) clears by itself; blocks live in `security_blocks`. To lift one early, delete its row.
- Support: a user reports the support code `MAT-XXXXXX`; search the logs for that `errorId`.

## Web Push keys

Generate a VAPID pair once with `java infra/scripts/GenerateVapidKeys.java` and set `MATIAS_VAPID_PUBLIC_KEY`, `MATIAS_VAPID_PRIVATE_KEY` and `MATIAS_VAPID_SUBJECT` (a `mailto:` address you own) in the environment. The private key never goes in the repository. The web gets the public key through its build variables. Without a private key the API only logs the reminder (ADR-008).

## Quality and security gates

- TDD: a failing test first, then the minimum code, then refactor. No domain code without its test.
- Layers: engine (Vitest, fast-check), Java domain (JUnit), architecture (ArchUnit, Spring Modulith), persistence and API (Testcontainers PostgreSQL), permission matrix, OpenAPI contract, E2E (Playwright, offline and double tap), load (k6: 5 users plus an abusive client), nightly sync against real DSQL, and `EXPLAIN` and query-count tests so no query scans a growing table or runs inside a loop.
- Gates in CI, one tool per question: SonarQube Cloud (quality gate, coverage of new code at least 80 %), mutation testing (PIT and Stryker, 80 % on the engine and 70 % on the Java domain), Semgrep with project rules, Trivy (dependencies, licenses, Terraform and compose), Gitleaks, OWASP ZAP and Schemathesis against the API, Lighthouse and axe on the web, OpenSSF Scorecard, CycloneDX SBOM per release, Dependabot weekly, Spotless, ESLint and Prettier.
- Dropped as duplicates: OWASP Dependency-Check, CodeQL, Checkov, tfsec, `pnpm audit`.
- Cognitive complexity at most 15 per Java method, ESLint `complexity` at most 10. Algorithms worse than O(n log n) on growing data are forbidden; no N+1.
- A finding that cannot be fixed is documented with reason, approver and review date; never silenced silently.

Every PR updates the contract, error codes and docs it touches.
