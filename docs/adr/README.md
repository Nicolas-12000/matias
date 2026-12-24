# Architecture decisions

One file per decision: context, decision, alternatives considered, consequences. A new dependency, cloud service or pattern change needs an ADR approved before the code. What is a product rule or a user need goes in [product documentation](../product/README.md), not here.

| ADR | Decision |
| --- | --- |
| [001](ADR-001-offline-first.md) | Offline-first: the local database feeds every screen; sync protocol and idempotency |
| [002](ADR-002-zero-cost-aws.md) | Zero-cost architecture on AWS always-free tiers, cost guardrails |
| [003](ADR-003-java-spring-lambda.md) | Java 21, Spring Boot, Modulith, `JdbcClient`, one JAR on Lambda |
| [004](ADR-004-aurora-dsql-postgres-sql.md) | Aurora DSQL with PostgreSQL-compatible SQL; portability without cloud SDKs in the domain |
| [005](ADR-005-contract-first-and-errors.md) | Contract-first API and the two-faced error model |
| [006](ADR-006-security-model.md) | Security model: identity, input, SQL, request guard chain, burst block, admin-created accounts, password delegation |
| [007](ADR-007-frontend-static-pwa.md) | Frontend: static export, PWA, minimal data, safe caching |
| [008](ADR-008-web-push-without-library.md) | Web Push with the JDK only and no payload |
| [009](ADR-009-service-worker-after-export.md) | Service worker built with Serwist and esbuild after the static export |
| [010](ADR-010-host-headers-and-strict-csp.md) | Host headers and a strict CSP with script hashes |
| [011](ADR-011-native-ui-primitives.md) | Native UI primitives before libraries (proposed) |
| [012](ADR-012-coach-relationship.md) | Coach access as a revocable link between two accounts, many to many and audited |
| [013](ADR-013-web-sign-in-and-session.md) | In-app sign-in, tokens in memory and a rotating refresh token on the device |
| [014](ADR-014-aws-sdk-for-cognito-accounts.md) | AWS SDK for Java, only to manage accounts in Cognito |
| [015](ADR-015-aws-runtime.md) | How the API runs on AWS: Lambda adapter, DSQL connector, guardian and shutdown (proposed) |
