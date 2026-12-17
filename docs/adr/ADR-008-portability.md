# ADR-008: Portability: AWS is where it runs, not what the code depends on

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The free tier or the owner's plans may change. Moving provider must mean changing adapters and infrastructure, never domain or use cases. The CI must prove the app runs without AWS.

## Decision

- No cloud SDK in `domain` or `application` (ArchUnit rule on `software.amazon.*`).
- Configuration only through environment variables: no ARNs, names or regions in code.
- Standard OIDC (configurable issuer and roles claim); the web uses a generic OIDC client with PKCE, not a vendor SDK.
- Ports for provider-specific things: `DatabaseCredentialsProvider`, `SecretProvider`, `Metrics`, and the `BlockStore` and `IdempotencyGate` implementations.
- Scheduled work is a use case with two triggers: the scheduled Lambda in AWS, and `POST /internal/jobs/{jobName}` (shared secret) anywhere else.
- Web Push is standard VAPID, not SNS or Pinpoint. Logs are JSON on stdout.
- The web is a static export that deploys to Amplify, Vercel, Cloudflare Pages or S3 plus CDN; the API URL and issuer arrive as `NEXT_PUBLIC_*`.
- `docker compose up` runs PostgreSQL, a mock OIDC issuer, the API and (later) the web, without any AWS account. The E2E suite runs against it in CI.

## Alternatives considered

- Build on AWS-specific services end to end: faster to wire, but locks the project and makes local testing hard.

## Consequences

- Some adapters exist twice (AWS and generic).
- Java does not run natively on Vercel, so a move there splits web and API (ADR-003).
- Today the compose file runs PostgreSQL, the OIDC mock and the API; the web service is not in it yet.
