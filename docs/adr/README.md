# Architecture decisions

One file per decision: context, decision, alternatives considered, consequences. A new dependency, cloud service or pattern change needs an ADR approved before the code. What is a product rule or a user need goes in [product documentation](../product/README.md), not here.

| ADR | Decision |
| --- | --- |
| [001](ADR-001-offline-first.md) | Offline-first: the local database feeds every screen; sync protocol and idempotency |
| [002](ADR-002-zero-cost-aws.md) | Zero-cost architecture on AWS always-free tiers, cost guardrails, account cap |
| [003](ADR-003-java-spring-lambda.md) | Java 21, Spring Boot, Modulith, `JdbcClient`, one JAR on Lambda |
| [004](ADR-004-aurora-dsql-postgres-sql.md) | Aurora DSQL with PostgreSQL-compatible SQL; portability without cloud SDKs in the domain |
| [005](ADR-005-contract-first-and-errors.md) | Contract-first API and the two-faced error model |
| [007](ADR-007-security-model.md) | Security model: identity, input, SQL, request guard chain, burst block, password delegation |
| [009](ADR-009-frontend-static-pwa.md) | Frontend: static export, PWA, minimal data, safe caching |
| [015](ADR-015-web-push-without-library.md) | Web Push with the JDK only and no payload |

Numbers are never reused, so gaps are decisions that were merged into another ADR or moved out.
