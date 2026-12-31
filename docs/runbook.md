# Runbook

How to run, test and understand the project on your own machine, and where it runs in production.

## Where it runs

| Part | Local | Production |
| --- | --- | --- |
| Web app | `localhost:3000` | [matias.amplify.app](https://matias.amplify.app), AWS Amplify Hosting, static files only |
| API and scheduled jobs | `localhost:8080` | AWS Lambda, in `us-east-1` |
| Database | PostgreSQL | Aurora DSQL |
| Accounts | Mock OIDC issuer | Amazon Cognito |

Production is live since December 26, 2026, and the site is public: anyone can use the app without an account. Accounts are by invitation only. The reasons behind each service are in [ADR-002](adr/ADR-002-zero-cost-aws.md) and [ADR-015](adr/ADR-015-aws-runtime.md).

## Run everything locally (no AWS)
1. `cp .env.example .env` and set the database password (never commit `.env`).
2. `docker compose up -d --build` starts PostgreSQL, a mock OIDC issuer (`oidc:9000`) and the API (`localhost:8080`).
3. Get a token: `infra/local/token.sh matias-user` (or `matias-admin` for the admin group). Call the API with `Authorization: Bearer <token>`.
4. Health check: `GET /v1/health` (public).

### The web app with test accounts
`cd frontend && pnpm dev` runs the app without accounts, so sign-in, coaches and people do not appear. To see them, with the containers above running, stop that server and run `pnpm dev:accounts`. It starts the same app on `localhost:3000` plus a small local gateway (`127.0.0.1:4000`) that imitates the identity provider and forwards `/v1` to the API. The gateway is for development only and listens only on this machine.

- To try everything: `demo@local.test`, password `local`. It is an `ADMIN` account; `pnpm seed:demo` (from `frontend/`, with `pnpm dev:accounts` running) gives it a routine and eight weeks of workouts. Running it again the same day changes nothing.
- Accounts: `ana@local.test`, `beto@local.test` (both `USER`) and `admin@local.test` (`ADMIN`). Password `local`; every emailed code is `123456`. Passwords and emails changed in the app last until the gateway stops.
- To try coaching, use two browsers (or one private window): one account generates the code, the other types it.
- To try invitations, sign in as `admin@local.test` and invite any address. No email is sent: that person signs in with the temporary password `local` and chooses their own. Invited accounts live in memory: restarting the API or the gateway forgets them, and the list keeps showing them as invited. After changing `infra/local/oidc-config.json` run `docker compose restart oidc`.

## Test and verify
- API: `cd api && ./mvnw verify` (needs Docker for Testcontainers). Includes Spotless, architecture rules, contract alignment, query plans and the error-catalog test.
- Regenerate the error catalog after changing `ErrorCode`: `./mvnw verify -Dcatalog.update=true`.
- Load test (k6, five users plus an abusive client): `docker run --rm --network host --add-host oidc:127.0.0.1 -e EXPECT_BLOCK=true -v $PWD/tests/load:/s grafana/k6 run /s/five-users.js`.
- Fuzzing: accept the data policy with the token first (`PUT /v1/me/consent`), then run Schemathesis against `contracts/openapi.yaml` with `--config-file tests/fuzz/schemathesis.toml --exclude-operation-id deleteMe`, from a temporary directory so no cache folders land in the repo. Without the policy almost every route answers 403, and a scanner that deletes its own account gets only 401 afterwards: a report full of 401 or 403 tested nothing. Scanners fire bursts, so start the API with `MATIAS_PROFILE=scan`. Compose defaults to `dev` (burst thresholds 10 times higher); production and the k6 run use `prod`, the real thresholds.

## Configuration (environment variables)
| Variable | Meaning | Default |
| --- | --- | --- |
| `MATIAS_DB_URL`, `MATIAS_DB_USER`, `MATIAS_DB_PASSWORD` | Database | local Postgres, password required |
| `MATIAS_ISSUER_URI` | OIDC issuer | local mock |
| `MATIAS_CLIENT_ID` | App client of the web; tokens issued to any other client get 401. Required with an `https` issuer: without it the API does not start | empty |
| `MATIAS_COGNITO_USER_POOL_ID` | User pool where accounts are created (ADR-014). Required with an `https` issuer. Empty: test accounts in memory, no emails | empty |
| `MATIAS_ROLES_CLAIM` | Claim with the roles | `cognito:groups` |
| `MATIAS_ALLOWED_ORIGIN` | Web origin for CORS (empty = no CORS) | empty |
| `MATIAS_MIN_CLIENT_VERSION` | Oldest web version accepted (older gets 426) | `0.0.0` |
| `MATIAS_VAPID_PUBLIC_KEY`, `MATIAS_VAPID_PRIVATE_KEY`, `MATIAS_VAPID_SUBJECT` | Web Push keys. Without a private key the API only logs the reminder (ADR-008) | empty |

## Operating notes
- A blocked client (429 `TEMPORARILY_BLOCKED`) clears by itself; blocks live in `security_blocks`. To lift one early, delete its row.
- Support: a user reports the support code `MAT-XXXXXX`; search the logs for that `errorId`.

## Data growth

Measured on PostgreSQL with the real migrations (3 tables, indexes included): 5 users x 5 years at the heaviest assumed use (6 sessions a week, 20 sets each) is 156,400 set entries.

| Table | Size | Bytes per row |
| --- | --- | --- |
| `training_set_entries` | 54 MB | 364 |
| `sync_applied_operations` (before retention) | 21 MB | 142 |
| `training_sessions` | 2.3 MB | 303 |

That is about 3 MB per user-year, so a 1 GiB database holds on the order of 300 user-years. Consequences:

- Set history is never summarised or deleted. The engine reads it set by set (stall window, strength trends), and a summary would change its results.
- `sync_applied_operations` is a replay cache, not history. The daily `cleanup` job deletes rows older than 90 days (indexed by `applied_at`). A retry after that window is safe because every operation is idempotent on the data itself.
- Tombstones (`deleted_at`) are kept: a device offline for months must still learn about deletions.
- A new device pulls its whole history once: about 13 pages of 500 changes per user-year, gzip-compressed, then only deltas.
- Revisit when a database passes 50 % of the free storage.

On the device, with the same 5 years (37,560 sets, desktop Chromium at phone size): "Hoy" is ready in 0.26 s, Progreso in 0.35 s and Progreso with the whole history in 1.4 s.

Space on the device, measured on 2026-12-30 with the real indexes and synthetic sets (160 a week, warm-ups included) in desktop Chromium, after closing the browser:

| Years | Sets | On disk | Without the stored natural key |
| --- | --- | --- | --- |
| 1 | 8,320 | 4.2 MB | 3.1 MB |
| 10 | 83,200 | 37 MB | 30 MB |

So nothing is compacted: Chromium already compresses the database, and a phone holds decades. Dropping the stored natural key loses no data, but it saves about 0.7 MB a year and needs a migration on every phone. Reconsider when the app takes more than 200 MB on a phone or Progreso takes more than 1 s to open with its default range. Safari was not measured.

## Free tiers, checked on 2026-12-25

| Service | Free every month | Source |
| --- | --- | --- |
| Lambda | 1,000,000 requests and 400,000 GB-s | [pricing](https://aws.amazon.com/lambda/pricing/) |
| Aurora DSQL | 100,000 DPU and 1 GB | [pricing](https://aws.amazon.com/rds/aurora/dsql/pricing/) |
| Cognito Essentials | 10,000 active users, no expiry; 50 emails a day with the default sender | [pricing](https://aws.amazon.com/cognito/pricing/), [quotas](https://docs.aws.amazon.com/cognito/latest/developerguide/quotas.html) |
| CloudWatch | 5 GB of logs, 10 alarms, 1,000,000 API calls (`GetMetricData` is always charged) | [pricing](https://aws.amazon.com/cloudwatch/pricing/) |
| EventBridge Scheduler | 14,000,000 invocations | [pricing](https://aws.amazon.com/eventbridge/pricing/) |
| SNS | 1,000,000 requests and 1,000 emails | [FAQ](https://aws.amazon.com/sns/faqs/) |
| KMS with AWS managed keys | 20,000 requests; a key of our own costs USD 1 a month | [pricing](https://aws.amazon.com/kms/pricing/) |
| Amplify Basic | 1,000,000 requests and 100 GB; it pauses, it never charges | [pricing](https://aws.amazon.com/amplify/pricing/) |

## Quality and security gates

- TDD: a failing test first, then the minimum code, then refactor. No domain code without its test.

| When | What runs |
| --- | --- |
| Every pull request | API: unit, architecture (ArchUnit, Spring Modulith), contract, permission matrix, query plans and integration tests on PostgreSQL, plus Spotless. Web: ESLint, types, contract, unit and property tests, build, Stryker on the engine (at least 80 %) and Lighthouse. Security: Gitleaks, Trivy (dependencies, licenses, Terraform and compose) and Semgrep with project rules. Licence headers. SonarQube Cloud, when its token is set |
| Every night | Security again, Schemathesis and OWASP ZAP against the API, and the k6 load test |
| Every week | OpenSSF Scorecard and Dependabot |
| Every release | CycloneDX SBOM |
| By hand, before a pull request | Playwright and axe (`cd frontend && pnpm build:e2e && pnpm e2e`), and PIT on the Java domain (at least 70 %) |

- Dropped as duplicates: OWASP Dependency-Check, CodeQL, Checkov, tfsec, `pnpm audit`.
- Algorithms worse than O(n log n) on growing data are forbidden; no N+1.
- A finding that cannot be fixed is documented with reason, approver and review date; never silenced silently.

Every PR updates the contract, error codes and docs it touches.
