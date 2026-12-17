# ADR-006: Sync protocol: outbox push, cursor pull, idempotency by category

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Offline-first (ADR-001) needs a protocol that never loses or duplicates a set, survives retries and double taps, and costs few requests.

## Decision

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

## Alternatives considered

- WebSocket or push-based sync: needs always-on resources, against ADR-002.
- CRDTs: more machinery than this data needs.

## Consequences

- `updated_at` is the transaction's `now()`. A very slow push could commit with a timestamp older than a cursor already issued. Acceptable for 5 users; revisit before opening to more.
- A new device reads all its history once, in pages. Measure before optimizing.
- The contract does not yet type the `data` of each change (backend plan B5d).
