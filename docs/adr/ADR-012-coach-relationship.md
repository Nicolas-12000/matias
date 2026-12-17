# ADR-012: Coach as a relationship, not a global role

- **Status:** proposed (not for v1.0)
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A coach should see an athlete's routine, sessions, sets, weights and body weight, and be able to edit the routine, but not log sets. `ADMIN` is a global role and must keep seeing no personal data.

## Decision

- Model the coach as a **link between two accounts**, not a Cognito group. Table `coaching_links` in a new module `coaching`: `athlete_id`, `coach_id`, `status` (`PENDING`, `ACTIVE`, `REVOKED`), `consented_at`, `consent_version`, `revoked_at`.
- The athlete invites and can revoke at any time. The coach cannot create a link alone.
- A domain access policy decides if the caller is the owner or the active coach of the owner. `owner_id` of the data never changes.
- Coach permissions: read routine, sessions, sets, body entries and progress; write `routine`, `routineDay` and `routineExercise` through sync. Coach cannot write sets, sessions or body data, export or delete the athlete's account.
- Every coach edit is audited (who, when, entity). The athlete sees it in the app.
- Coach edits use the normal sync conflict rule (`clientUpdatedAt`).

## Consequences

- Body weight and training history are health data (Ley 1581, sensitive data). The athlete's authorization must be explicit, specific and revocable. Review with a lawyer before opening to more users.
- The permission matrix test grows with a coach row. This is the main cost and the main risk.
- Needs a contract change, new `ErrorCode` values (for example `COACH_LINK_NOT_ACTIVE`) and a Spanish message for each.
- Schedule after B5 (sync) and the permission matrix of B8. Not in v1.0.
