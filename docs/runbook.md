# Runbook

Today the project runs locally. The AWS side is written, but nothing has been applied (see "Infrastructure with Terraform").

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
- Fuzzing: run Schemathesis against `contracts/openapi.yaml` with `--config-file tests/fuzz/schemathesis.toml`, from a temporary directory so no cache folders land in the repo. Scanners fire bursts, so start the API with `MATIAS_PROFILE=scan`. Compose defaults to `dev` (burst thresholds 10 times higher); production and the k6 run use `prod`, the real thresholds.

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

- Never turn on DSQL point-in-time recovery: it is off by default and its storage is [outside the free tier](https://aws.amazon.com/rds/aurora/dsql/pricing/).
- Lambda keeps [100 units of concurrency unreserved](https://docs.aws.amazon.com/lambda/latest/dg/configuration-concurrency.html) and new accounts start with less, so reserving 5 may need a quota increase first (free).

## Infrastructure with Terraform
Nothing has been created in AWS. `infra/terraform/bootstrap` has the USD 0.01 budget alert and the role GitHub Actions uses to deploy; `infra/terraform/aws` has Cognito, DSQL, the two Lambda functions, the schedules and the shutdowns (ADR-015). The state goes to HCP Terraform (free), never to S3.

- Check the files without an account or credentials: `terraform init -backend=false && terraform validate` in each folder.
- The outputs `api_environment` and `web_environment` are the variables of the API and of the web build.

### First deploy
1. Apply `bootstrap` by hand, with `TF_CLOUD_ORGANIZATION`, `TF_WORKSPACE=matias-bootstrap`, `TF_VAR_account_id`, `TF_VAR_owner_email` and `TF_VAR_github_repository` (`owner/name`).
2. In Service Quotas, check that the Lambda concurrency of the account allows reserving 5; ask for more if not.
3. Write the VAPID private key to SSM Parameter Store as a `SecureString` named `/matias/vapid-private-key`.
4. In GitHub, create the environment `production` with required approval, and set:
   - variables: `TF_CLOUD_ORGANIZATION`, `AWS_ACCOUNT_ID`, `AWS_DEPLOY_ROLE_ARN`, `OWNER_NAME`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `AMPLIFY_APP` (empty until the site exists), and for the site `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_AUTH_URL`, `NEXT_PUBLIC_AUTH_CLIENT_ID`;
   - secrets: `TF_API_TOKEN`, `OWNER_EMAIL`, `VAPID_SUBJECT`, `PRIVACY_CONTACT`.
5. Run the `deploy` workflow from `main`, then confirm the subscription email from SNS.
6. Check that the API is still on: creating the budget might send a test message to the shutdown topic.
7. Confirm the metric names the guardian reads with `aws cloudwatch list-metrics` (`AWS/AuroraDSQL`, and `AWS/AmplifyGen3` once the site exists). The AWS page names the DSQL dimension both `ClusterId` and `ResourceId`; the code uses `ClusterId`. A metric without data counts as "could not be measured", never as zero: an email about it in the first hours after a deploy is normal, later it means a name changed.
8. Run the `site-mode` workflow. The deploy role has no Amplify permissions yet; add them when the site is created.

First real invitation: check that the email arrives, that `{username}` shows the email address, and the daily limit of the default sender in Service Quotas.

### Turning the API on again
After the burst alarm or the budget turns it off: find the cause, then set the reserved concurrency of `matias-api` to 5 and remove its tag `matias:off-by`. The guardian only turns it on by itself, on a new month, when a free tier turned it off.

### Destroy
`infra/scripts/destroy.sh <env> --confirm-users-exported` deletes everything, with a plan and a typed confirmation first. It needs `MATIAS_AWS_ACCOUNT_ID` and the `TF_VAR_*` of the stack, including `TF_VAR_api_package` pointing to a built ZIP. It has not been run against a real account.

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
