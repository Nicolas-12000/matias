# ADR-015: How the API runs on AWS: Lambda adapter, DSQL connector, guardian and shutdown

- **Status:** accepted (approved by the owner on 2026-12-23)
- **Date:** 2026-12-23
- **Author:** Nicolás Alejandro García Pasmiño

## Context

ADR-002, 003 and 004 chose Lambda, Aurora DSQL and the $0 safety nets, but not the libraries that connect them, and ADR-014 allows the AWS SDK only for Cognito. Nothing is applied in AWS yet.

## Decision

**New dependencies**

| Dependency | Why |
| --- | --- |
| `com.amazonaws.serverless:aws-serverless-java-container-springboot4` | Turns a Function URL event into a request for the same Spring application |
| `software.amazon.dsql:aurora-dsql-jdbc-connector` | Signs in to DSQL with short-lived IAM tokens: no database password exists |
| AWS SDK `lambda` and `cloudwatch` | The guardian reads usage and turns the API off and on |
| Maven Shade plugin (build only) | Packages the ZIP that Lambda expects |

**Two functions, one JAR**
- `matias-api`: Function URL, arm64, SnapStart, 10 s, reserved concurrency 5. It checks the token itself; without a valid one a request never reaches a use case.
- `matias-jobs`: no public address. EventBridge Scheduler starts the daily reminder, the cleanup and the guardian; SNS starts the shutdown.

**Shutdown.** Three triggers end in the same action, reserved concurrency 0 on `matias-api`: more than 2,000 invocations in one minute (alarm), 80 % of any free tier (guardian, every hour) and a cost above USD 0.01 (budget). With 0, the URL answers 429 without running code, and the app keeps working offline. The guardian turns the API on again on day 1, only if the guardian itself turned it off. After a burst, the owner does it by hand.

**Database.** The application role can only read and write rows; migrations use another role, only from the deploy workflow. Hikari closes connections at 55 minutes because DSQL cuts them at 60. The `dsql` folders are written for its rules: one schema change per transaction and `CREATE INDEX ASYNC`. Flyway is tried first on a real cluster; if it cannot run there, a small runner replaces it and is recorded here.

**Deploy.** GitHub Actions signs in with OIDC, without stored keys, and its role is limited to the services in ADR-002. Order: budget, alarm and shutdown first, then the database, the API and the site.

## Alternatives considered

- **Lambda Web Adapter** (runs the plain HTTP server inside Lambda): no Java dependency, but it adds an external layer to trust and update. Its behaviour with SnapStart was not checked.
- **Generating the DSQL token with the SDK alone**: one dependency fewer, but the renewal in the connection pool becomes our code.
- **CloudFront with WAF from day one**: keeps the API online during an attack; not needed to stay at $0 (ADR-002).

## Consequences

- An attack can turn the API off, but not run up a bill: that is the accepted trade.
- A new AWS account may start with a concurrency quota too low to reserve 5; the increase is requested before the first deploy.
- The adapter is compiled against Spring Boot 4.0 and the API uses 4.2: the first task is a test that sends a real Function URL event through it.
- Cold start, partial indexes, `ON CONFLICT` and `statement_timeout` on DSQL are only confirmed on a real cluster.
