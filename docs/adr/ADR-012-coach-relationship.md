# ADR-012: Coach as a relationship, not a global role

- **Status:** proposed (not for v1.0)
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A coach should see an athlete's routine, sessions, sets, weights and body weight, and be able to edit the routine, but not log sets. `ADMIN` is a global role and must keep seeing no personal data.

## Decision

- Model the coach as a **link between two accounts**, not a Cognito group. Table `coaching_links` in a new module `coaching`: `athlete_id`, `coach_id`, `status` (`PENDING`, `ACTIVE`, `REVOKED`), `consented_at`, `consent_version`, `revoked_at`. Table `coaching_invite_codes`: `code`, `athlete_id`, `expires_at`, `used_at`.
- Linking works with a code, not with a role:
  1. The athlete taps "Generate code" in the profile. The code has 8 Crockford base32 characters, lasts 24 hours and works once. A new code replaces the old one.
  2. The coach types the code. This creates a `PENDING` request and consumes the code.
  3. The athlete gets a Web Push notice and also sees the request in the profile. Accepting makes the link `ACTIVE`. The accept action is the explicit authorization of Ley 1581 (stored with date and text version).
  4. Either side can revoke at any time.
- Four-digit codes were rejected: 10^4 values can be guessed in minutes. With 8 characters, a 24-hour life and 5 failed redeems per hour per user (then `TEMPORARILY_BLOCKED`), guessing is not practical.
- Cost rules for the $0 limit: everything is on demand, no periodic job, no automatic rotation. A full link costs 3 requests. Expired codes are deleted by the existing daily cleanup. The coach does not poll: coach reads use the same cursor `pull`, only when the app or an athlete screen opens.
- Routes live in one `CoachingController` (extra controller justified: they serve another actor): `POST /v1/coaching/invite-code`, `POST /v1/coaching/links`, `GET /v1/coaching/links`, `POST /v1/coaching/links/{id}/accept`, `DELETE /v1/coaching/links/{id}`, `GET /v1/coaching/athletes/{athleteId}/sync/pull`, `POST /v1/coaching/athletes/{athleteId}/sync/push` (routine entities only).
- A domain access policy decides if the caller is the owner or the active coach of the owner. `owner_id` of the data never changes.
- Coach permissions: read routine, sessions, sets, body entries and progress; write `routine`, `routineDay` and `routineExercise` through sync. Coach cannot write sets, sessions or body data, export or delete the athlete's account.
- Every coach edit is audited (who, when, entity). The athlete sees it in the app.
- Coach edits use the normal sync conflict rule (`clientUpdatedAt`).

## Consequences

- Body weight and training history are health data (Ley 1581, sensitive data). The athlete's authorization must be explicit, specific and revocable. Review with a lawyer before opening to more users.
- The permission matrix test grows with a coach row. This is the main cost and the main risk.
- Needs a contract change, new `ErrorCode` values (for example `COACH_LINK_NOT_ACTIVE`) and a Spanish message for each.
- Schedule after B5 (sync) and the permission matrix of B8. Not in v1.0.
