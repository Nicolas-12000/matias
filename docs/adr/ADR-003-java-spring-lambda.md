# ADR-003: Java 21, Spring Boot, Spring Modulith, JdbcClient, one JAR on Lambda

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The API has several modules and one person maintains it. It must run on Lambda for $0 and also as a normal server.

## Decision

- Java 21 (LTS, Lambda `java21` runtime with SnapStart), Spring Boot 4, Spring Security as OAuth2 resource server, Spring Modulith for module boundaries.
- Modules: `identity`, `catalog`, `routines`, `training`, `body`, `sync`, `notifications`, `coaching`, plus an open `shared`. Each has `api/`, `domain/`, `application/`, `infrastructure/`. Other modules may only use the `api` package. No foreign keys across modules.
- `JdbcClient` with explicit SQL, no ORM: faster cold start, DSQL has no sequences and uses optimistic concurrency, and explicit SQL is easy to audit (ADR-006).
- One JAR, two functions: `matias-api` (Function URL) and `matias-jobs` (Scheduler and SNS). Outside Lambda the same JAR is a plain HTTP server.
- Thin controllers, one use case per action, orchestrators only for flows that cross modules (`SyncPushOrchestrator`, `SyncReadOrchestrator`). Rules are enforced by ArchUnit and `ApplicationModules.verify()`.
- Virtual threads for independent reads; writes of one user stay in one transaction, in order.

## Alternatives considered

- Node or Kotlin on Lambda: faster cold starts, but Spring Modulith and ArchUnit let the tests check the borders between modules, and SnapStart makes up for much of the cold start.
- JPA: heavier startup and hides the SQL that DSQL's limits make important.
- Microservices: out of scope (cost and complexity).

## Consequences

- Cold start must be measured with and without SnapStart and published in the README.
- Java cannot run natively on Vercel; moving the web to Vercel means the API runs elsewhere as a container (ADR-004).
- Changing the persistence approach requires a new ADR.
