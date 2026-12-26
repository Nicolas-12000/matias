# Architecture decisions

An ADR records a decision that shapes how the system is built, has real alternatives and is hard to undo: a dependency, a cloud service, a pattern or a security boundary. A rule of the product, a number of the training engine or a screen is a [requirement](../product/requirements.md), not an ADR.

- **Format:** context, decision, alternatives considered and consequences. Decisions that only make sense together share a file (the sync protocol with offline-first, portability with the database, passwords and closed sign-up with the security model).
- **Status:** proposed, accepted or superseded. All of them are accepted today.
- **Before the code:** a new one is approved before writing what it decides.
- **Afterwards:** an accepted decision is not rewritten. If it changes, a new ADR replaces it and both link to each other; only facts that went out of date are corrected in place.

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
| [011](ADR-011-native-ui-primitives.md) | Native UI primitives before libraries |
| [012](ADR-012-coach-relationship.md) | Coach access as a revocable link between two accounts, many to many and audited |
| [013](ADR-013-web-sign-in-and-session.md) | In-app sign-in, tokens in memory and a rotating refresh token on the device |
| [014](ADR-014-aws-sdk-for-cognito-accounts.md) | AWS SDK for Java, only to manage accounts in Cognito |
| [015](ADR-015-aws-runtime.md) | How the API runs on AWS: Lambda adapter, DSQL connector, guardian and shutdown |
| [016](ADR-016-rest-over-notification.md) | Proposed: a quiet notification when the rest ends, also with the app in the background |
