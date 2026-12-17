# Architecture decision records

One file per decision: context, decision, alternatives considered, consequences. A new dependency, cloud service or pattern change needs an ADR approved before the code. Status values: `proposed`, `accepted`, `superseded by ADR-NNN`.

| ADR | Decision | Status |
| --- | --- | --- |
| [001](ADR-001-offline-first.md) | Offline-first: the local database feeds every screen | accepted |
| [002](ADR-002-zero-cost-aws.md) | Zero-cost architecture on AWS always-free tiers, cost guardrails, account cap | accepted |
| [003](ADR-003-java-spring-lambda.md) | Java 21, Spring Boot, Modulith, `JdbcClient`, one JAR on Lambda | accepted |
| [004](ADR-004-aurora-dsql-postgres-sql.md) | Aurora DSQL with PostgreSQL-compatible SQL and per-dialect migrations | accepted, DSQL spike pending |
| [005](ADR-005-contract-first-and-errors.md) | Contract-first API and the two-faced error model | accepted |
| [006](ADR-006-sync-protocol.md) | Sync protocol: outbox push, cursor pull, idempotency categories | accepted |
| [007](ADR-007-security-model.md) | Security model: identity, input, SQL, request guard chain, burst block | accepted |
| [008](ADR-008-portability.md) | Portability: no cloud SDK in the domain, runs locally without AWS | accepted |
| [009](ADR-009-frontend-static-pwa.md) | Frontend: static export, PWA, minimal data, safe caching | accepted, two open points |
| [010](ADR-010-license.md) | Project license (PolyForm Noncommercial plus additional terms) | accepted |
| [011](ADR-011-age-bands.md) | Age bands for recovery parameters | proposed, after v1.0 |
| [012](ADR-012-coach-relationship.md) | Coach as a link between accounts, by one-time code | proposed, after v1.0 |
| [013](ADR-013-quality-and-security-automation.md) | TDD and automated quality and security gates | accepted |
| [014](ADR-014-password-change.md) | Password change and recovery are delegated to the identity provider | accepted |
| [015](ADR-015-engine-progression-and-fatigue.md) | Engine: three strength numbers, failed-jump rollback, staged stalls, fatigue signals | proposed, items pending owner choice |
| [016](ADR-016-no-sex-dependent-calculations.md) | No calculation depends on sex or gender | proposed |
| [017](ADR-017-training-experience.md) | Training experience and routine age as engine inputs | proposed, after v1.0 |
