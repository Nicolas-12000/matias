# ADR-013: Test-driven development and automated quality and security gates

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The project is a portfolio piece and handles personal data. Quality must be demonstrable with numbers, and each tool must answer one question only.

## Decision

- TDD: a failing test first, then the minimum code, then refactor. No domain code without its test.
- Layers: engine (Vitest, fast-check), Java domain (JUnit), architecture (ArchUnit, Spring Modulith), persistence and API (Testcontainers PostgreSQL), permission matrix, OpenAPI contract, E2E (Playwright, offline and double tap), load (k6: 5 users plus an abusive client), nightly sync against real DSQL, and `EXPLAIN` and query-count tests so no query scans a growing table or runs inside a loop.
- Gates in CI, one tool per question: SonarQube Cloud (quality gate, coverage of new code at least 80 %), mutation testing (PIT and Stryker, 80 % on the engine and 70 % on the Java domain), Semgrep with project rules, Trivy (dependencies, licenses, Terraform and compose), Gitleaks, OWASP ZAP and Schemathesis against the API, Lighthouse and axe on the web, OpenSSF Scorecard, CycloneDX SBOM per release, Dependabot weekly, Spotless, ESLint and Prettier.
- Dropped as duplicates: OWASP Dependency-Check, CodeQL, Checkov, tfsec, `pnpm audit`.
- Cognitive complexity at most 15 per Java method, ESLint `complexity` at most 10. Algorithms worse than O(n log n) on growing data are forbidden; no N+1.
- A finding that cannot be fixed is documented with reason, approver and review date; never silenced silently.

## Alternatives considered

- Several overlapping scanners: more noise and the same findings.

## Consequences

- Status today: Spotless, JaCoCo report, ArchUnit and Modulith, contract test, error-catalog test, query-plan tests, Schemathesis and k6 run locally. Not yet run: PIT, the JaCoCo gate, ZAP, Trivy and the GitHub workflows (no remote yet).
- Every PR must update the contract, error codes and docs it touches.
