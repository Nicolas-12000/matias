# ADR-015: How the API runs on AWS: Lambda adapter, DSQL connector, guardian and shutdown

- **Status:** accepted (approved by the owner on 2026-12-23)
- **Date:** 2026-12-23
- **Author:** Nicolás Alejandro García Pasmiño

## Context

ADR-002, 003 and 004 chose Lambda, Aurora DSQL and the $0 safety nets, but not the libraries that connect them, and ADR-014 allows the AWS SDK only for Cognito. It was first deployed on December 26, 2026: the API answers, SnapStart is in use and the migrations ran on a real DSQL cluster. The shutdown has not been tried in production yet.

## Decision

**New dependencies**

| Dependency | Why |
| --- | --- |
| `com.amazonaws.serverless:aws-serverless-java-container-springboot4` | Turns a Function URL event into a request for the same Spring application |
| `software.amazon.dsql:aurora-dsql-jdbc-connector` | Signs in to DSQL with short-lived IAM tokens: no database password exists |
| AWS SDK `lambda`, `cloudwatch` and `sns` | The guardian reads usage, turns the API off and on and emails the owner |
| maven-assembly-plugin (build only) | `./mvnw -Plambda package` makes the ZIP, with the libraries in `lib/` |

The ZIP is 47.9 MB and a direct upload allows 50 MB (S3 would cost money). To fit, the Spring Modulith starter and its runtime were removed, leaving `spring-modulith-api`, and the one SSM call is signed by hand (`SsmSecret`) without the SSM client.

**Two functions, one JAR**
- `matias-api`: Function URL, arm64, SnapStart, 10 s. The `live` alias moves to a new version only when its snapshot is ready, because a version that is still pending cannot be invoked. Its concurrency can be reserved with the Terraform variable `api_concurrency`, off by default. It checks the token itself; without a valid one a request never reaches a use case.
- `matias-jobs`: no public address. EventBridge Scheduler has two schedules: an hourly one for the guardian and the daily reminder, and a daily one for the cleanup. SNS starts the shutdown.

**Secrets.** The VAPID private key is written by hand once to SSM at `/matias/vapid-private-key`, so Terraform never sees it. Only `matias-jobs` reads it.

**Outside Lambda.** `ServerlessAutoConfiguration`, which comes with the adapter, replaces the web server and leaves the API with no open port. It is excluded by default and allowed again in the `lambda` profile.

**Shutdown.** Three triggers end in the same action, reserved concurrency 0 on `matias-api`: more than 2,000 invocations in one minute (alarm), 80 % of any free tier (guardian, every hour) and a cost above USD 0.01 (budget). With 0, the URL answers 429 without running code, and the app keeps working offline. The guardian turns the API on again on day 1, only if the guardian itself turned it off. After a burst, the owner does it by hand. Database storage at 80 % turns the whole API off too, not only the writes. The guardian measures Lambda, DSQL, logs and, once it exists, the Amplify site (which only warns); it does not measure Cognito users.

**Database.** The application role can only read and write rows; migrations use another role, only from the deploy workflow. Hikari closes connections at 55 minutes because DSQL cuts them at 60. The `dsql` folders are written for its rules: one schema change per transaction, `CREATE INDEX ASYNC` and no sort order in index keys (PostgreSQL scans the ascending index backwards for `DESC`). `DsqlSchemaTest` rejects syntax DSQL does not accept. On DSQL the migrations are applied by `infra/scripts/migrate-dsql.sh` instead of Flyway: `psql`, one statement per transaction, waiting for the asynchronous indexes. It also creates `matias_app` with read and write of rows only. A transaction changes at most 3,000 rows, so large deletes run in batches of 1,000.

**Deploy.** GitHub Actions signs in with OIDC, without stored keys, and its role is limited to the services in ADR-002. `deploy.yml` creates the database and the roles, runs the migrations and then applies everything else, alarm and budget included, in the same run. The site is published apart, with `site-mode.yml`; the Amplify app is not managed by Terraform.

## Alternatives considered

- **Lambda Web Adapter** (runs the plain HTTP server inside Lambda): no Java dependency, but it adds an external layer to trust and update. Its behaviour with SnapStart was not checked.
- **Generating the DSQL token with the SDK alone**: one dependency fewer, but the renewal in the connection pool becomes our code.
- **CloudFront with WAF from day one**: keeps the API online during an attack; not needed to stay at $0 (ADR-002).

## Consequences

- An attack can turn the API off, but not run up a bill: that is the accepted trade.
- A new AWS account may start with a limit of 10 executions, and AWS requires 100 unreserved, so nothing can be reserved until the increase is approved. Until then the ceiling is the account limit, and `matias-api` shares it with `matias-jobs`. If an attack takes all 10, the shutdown is not lost: SNS invokes asynchronously and Lambda retries a throttled event for up to 6 hours, but it can arrive late.
- `api_concurrency` is applied by its own Terraform step, not by the function resource, because a deploy must never turn on an API that is off. When the guardian turns the API on, it restores that value, or removes the limit if there is none.
- AWS documents 0 as the way to stop a function, but not what happens in an account limited to 10. It is confirmed with a drill right after the first deploy.
- The adapter is compiled against Spring Boot 4.0 and the API uses 4.2: the first task is a test that sends a real Function URL event through it.
- Cold start, partial indexes, `ON CONFLICT` and `statement_timeout` on DSQL are only confirmed on a real cluster.
