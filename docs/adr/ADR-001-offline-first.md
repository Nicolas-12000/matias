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
- The engine takes everything it needs as input, including the equipment profile of the gym, so a suggestion never needs the network. Session lifecycle that depends on time (auto-close after 2 hours without sets, reopening for 72 hours) is applied by the client when the app opens: no scheduled server job exists for it. If two offline devices each sync an open session, the server closes the older one at its last set; no set is lost.

## Alternatives considered

- Online-first with a cache: simpler server, but every screen costs requests and breaks in the gym.
- A sync framework (CRDT or a vendor service): heavier, a new dependency and cost, and the data model here is simple enough for last-writer-wins by `clientUpdatedAt` (see Sync protocol below).

## Consequences

- The client is the larger part of the work: engine, outbox and sync client.
- Conflicts are possible and resolved by rule (see Sync protocol below).
- A device that is never opened again leaves its session open until another device syncs a newer one. Accepted: it costs no scheduled invocation.
- Local data is sensitive: per-user database, wipe on logout, never cache API responses in the browser (ADR-007).

## Sync protocol: outbox push, cursor pull, idempotency by category

### Context

Offline-first needs a protocol that never loses or duplicates a set, survives retries and double taps, and costs few requests.

### Decision

**Push** (`POST /v1/sync/push`): up to 100 operations, each with `opId`, `entity`, `action` (`UPSERT` or `DELETE`), `entityId`, `clientUpdatedAt`, `payload`. Twelve entities: `routine`, `routineDay`, `routineExercise`, `personalExercise`, `workoutSession`, `setEntry`, `deloadPeriod`, `pausePeriod`, `bodyWeightEntry`, `weightGoal`, `bodyPhase`, `exerciseSettings`.
- A known `opId` returns its stored result without re-applying (`sync_applied_operations`, key `(owner_id, op_id)`).
- One rejected operation does not stop the others.
- The whole batch is one transaction; if a database error aborts it, operations are applied one by one so a single bad row cannot sink the rest.
- Conflict: the later `clientUpdatedAt` wins; an older write is ignored without error. A `clientUpdatedAt` more than 1 day in the future is rejected.
- Deleting writes a tombstone.

**Pull** (`GET /v1/sync/pull?cursor=`): changes with `(updated_at, id)` greater than the cursor, own data plus the global catalog, tombstones included, pages of up to 500 with `hasMore`. Each module answers with one query; modules are read in parallel. Payloads list their fields explicitly (a new column never leaks by accident). An empty page is the normal case and is cheap.

**Stats** (`GET /v1/sync/stats`): live rows per entity, to compare with the local counts.

**Idempotency by category** (every button belongs to one):
- A, local with a natural key: set entry, body weight of the day, start or finish session.
- B, local without a natural key: `opId` created on tap plus the button locked.
- C, online and creating: `Idempotency-Key` header, response stored 24 h; same key with another body gives `422 IDEMPOTENCY_KEY_REUSED`.
- D, idempotent by nature: `PUT`, `DELETE`, state transitions.

**Client rules:** batch with a 2 s quiet period and 10 s maximum, one sync at a time per browser (Web Locks), circuit breaker after 3 failures, always honour `Retry-After`, no polling.

### Alternatives considered

- WebSocket or push-based sync: needs always-on resources, against ADR-002.
- CRDTs: more machinery than this data needs.

### Consequences

- `updated_at` is the transaction's `now()`. A very slow push could commit with a timestamp older than a cursor already issued. Acceptable for 5 users; revisit before opening to more.
- A new device reads all its history once, in pages. Measure before optimizing.
