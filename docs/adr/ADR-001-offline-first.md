# ADR-001: Offline-first, local database as the source for every screen

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The app is used in a gym, often with poor or no signal. Logging a set must never wait for a network, and the product must cost $0 to run (ADR-002), so every avoidable request is both a UX and a cost problem.

## Decision

- The UI reads only from IndexedDB (Dexie). No screen calls the API to render.
- Every write goes to IndexedDB and to an outbox in one local transaction. Sync moves the outbox out (`push`) and brings changes in (`pull`) in the background.
- Offline is not an error: the UI only shows a "pending to sync" counter.
- The training engine (`packages/engine`) runs on the device. Suggestions, warmups and alerts are computed locally and never wait for the server.
- Without an account the app runs as a demo, fully local, with sync off.

## Alternatives considered

- Online-first with a cache: simpler server, but every screen costs requests and breaks in the gym.
- A sync framework (CRDT or a vendor service): heavier, a new dependency and cost, and the data model here is simple enough for last-writer-wins by `clientUpdatedAt` (ADR-006).

## Consequences

- The client is the larger part of the work: engine, outbox and sync client.
- Conflicts are possible and resolved by rule (ADR-006).
- Local data is sensitive: per-user database, wipe on logout, never cache API responses in the browser (ADR-009).
