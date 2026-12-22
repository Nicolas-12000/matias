# ADR-012: Coach access is a relationship, not a role

- **Status:** proposed (waiting for the owner)
- **Date:** 2026-12-21
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A coach must see one athlete's data and edit their routine, while `ADMIN` must keep seeing no personal data (ADR-006). Body weight and training history are sensitive data under Colombian Law 1581 of 2012, so access needs the athlete's explicit and revocable authorization. Everything must stay inside the free tier (ADR-002).

## Decision

- Authorization comes from a **link between two accounts** (`coaching_links` in a new module `coaching`: `PENDING`, `ACTIVE`, `REVOKED`), not from an identity provider group or a token claim. Any user can coach another.
- **Linking:** the athlete generates a code (8 Crockford base32 characters, 24 hours, single use). The coach redeems it, which creates a `PENDING` request. The link becomes `ACTIVE` only when the athlete accepts; the date and the version of the text accepted are stored. Either side can end it at any time.
- **Permissions:** with an `ACTIVE` link the coach reads the routine, sessions, sets, body weight and progress of that athlete, and edits `routine`, `routineDay` and `routineExercise`. The coach never logs sets, sessions or body weight, never sees other athletes, and never exports or deletes the account.
- `owner_id` never changes. One domain policy decides whether the caller is the owner or the owner's active coach.
- Coach edits are audited and visible to the athlete; conflicts follow the normal `clientUpdatedAt` rule.
- No polling: the coach reads through the same cursor `pull` when opening an athlete. A link costs three requests. Failed redeems are limited to five per hour per user.

## Open questions for the owner

1. Does it enter v1.0, or stay after it as planned today?
2. How many coaches can an athlete have at once: one, up to three, or no limit?
3. Is there a read-only link, or can every coach edit the routine?
4. Can the athlete share training but hide body weight?

## Alternatives considered

- **A `COACH` role in the token.** A role is global: every coach could ask for any athlete, and revoking would mean editing the identity provider.
- **Copying the athlete's data into the coach's account.** Duplicates health data and breaks "one owner per row".
- **Four-digit codes.** 10,000 values are guessable in minutes.

## Consequences

- "Nobody sees another person's data" changes in one place, the access policy, which needs the most tests: permission matrix rows for active, pending and revoked links.
- It needs accounts and sync working first.
- The authorization text needs a legal review before the app opens to more people.
