# ADR-005: Contract-first API and the two-faced error model

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Two clients (web and tests) and one server must not drift. Errors must be auditable for developers and friendly for people in the gym, without leaking internals.

## Decision

- `contracts/openapi.yaml` is the only source of the HTTP contract. No endpoint exists before it is in the file. `OpenApiContractTest` checks that server routes match the contract and that the `ErrorCode` enum matches the contract enum. The TypeScript client is generated from it and never edited by hand.
- Base path `/v1`, camelCase JSON, cursor pagination (`cursor`, `nextCursor`), requests reject unknown fields, enums reject numbers.
- Errors use RFC 9457 `application/problem+json` with `code`, `errorId` and optional `fieldErrors`. `errorId` is `MAT-` plus 6 Crockford base32 characters, logged and shown to the user as a support code.
- Technical face: JSON logs, English, sanitized, with stack for 5xx. User face: Spanish message from `packages/i18n`, chosen by `code`. The two never mix; the UI never shows `title`.
- Asking for something private of another user returns 404, not 403.
- `docs/error-catalog.md` is generated from `ErrorCode` by a test, and every code must have a Spanish message (checked in CI).
- Breaking changes go to `/v2`; the web sends `X-Client-Version` and an old client gets `426 CLIENT_UPDATE_REQUIRED` without losing its outbox.
- Schemathesis fuzzes the contract in CI: no 500s allowed.

## Alternatives considered

- Code-first (generate the spec from controllers): the spec follows the code, so drift hides.
- GraphQL: out of scope.

## Consequences

- Every API change touches the contract and its tests in the same PR.
- Codes are cheap to add but must be translated.
