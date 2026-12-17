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
- Fuzzing: run Schemathesis against `contracts/openapi.yaml` from a temporary directory so no cache folders land in the repo.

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
- Destroying infrastructure, the guardian and the emergency shutdown are described in ADR-002 and will be added here when they exist.

## Web Push keys

Generate a VAPID pair once with `java infra/scripts/GenerateVapidKeys.java` and set `MATIAS_VAPID_PUBLIC_KEY`, `MATIAS_VAPID_PRIVATE_KEY` and `MATIAS_VAPID_SUBJECT` (a `mailto:` address you own) in the environment. The private key never goes in the repository. The web gets the public key through its build variables. Without a private key the API only logs the reminder (ADR-015).
