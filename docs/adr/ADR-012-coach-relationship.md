# ADR-012: Coach access is a relationship, not a role

- **Status:** accepted (v1.0)
- **Date:** 2026-12-21
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A coach must see one athlete's data and edit their routine, while `ADMIN` must keep seeing no personal data (ADR-006). Body weight and training history are sensitive data under Colombian Law 1581 of 2012, so access needs the athlete's explicit and revocable authorization. Everything must stay inside the free tier (ADR-002).

## Decision

- Authorization comes from a **link between two accounts** (`coaching_links` in a new module `coaching`: `PENDING`, `ACTIVE`, `REVOKED`), not from an identity provider group or a token claim. Any user can coach another.
- **Linking:** the athlete generates a short single-use code (its format and limits are REQ-COACH-1 and REQ-COACH-4). The coach redeems it, which creates a `PENDING` request. The link becomes `ACTIVE` only when the athlete accepts; the date and the version of the text accepted are stored. Either side can end it at any time.
- **Many to many, without a cap:** an athlete can have several coaches and a coach several athletes. Each link is accepted and ended on its own. Coaches do not see each other.
- **Permissions:** with an `ACTIVE` link the coach reads the athlete's routine, sessions, sets, body weight and progress, and edits `routine`, `routineDay` and `routineExercise`. The coach never logs sets, sessions or body weight, never sees other athletes, and never exports or deletes the account. Two limits follow from least privilege: pause periods stay hidden, because their reason can be an illness, and a coach cannot change who can see a routine.
- **`owner_id` never changes.** One policy (`CoachAccess`) decides whether the caller is an active coach of that athlete. It runs inside the same transaction as the write.
- **Every coach edit is audited:** who, when, and the row before and after, in the same transaction as the edit. The athlete reads the list. Conflicts follow the normal `clientUpdatedAt` rule.
- Without an active link, every athlete route answers `404 COACH_LINK_NOT_ACTIVE`, whether the athlete exists or not.
- No polling: the coach reads through the same cursor `pull` when opening an athlete. A link costs three requests. Failed redeems are limited to five per hour per user.

## Alternatives considered

- **A `COACH` role in the token.** A role is global: every coach could ask for any athlete, and revoking would mean editing the identity provider.
- **Copying the athlete's data into the coach's account.** Duplicates health data and breaks "one owner per row".
- **A read-only link, and hiding body weight.** Each one adds a choice to the accept screen and a dimension to the permission matrix. Left out until someone needs it; a `scope` column on the link is enough to add them.
- **Four-digit codes.** 10,000 values are guessable in minutes.

## Consequences

- "Nobody sees another person's data" changes in one place, the access policy, which needs the most tests: permission matrix rows for active, pending and revoked links.
- A row's audit entry shows the net change of one push, not each keystroke. Changes that are not in the list were made by the athlete.
- The coach's device keeps a copy of the athlete's data until it learns the link ended; it must delete it on `COACH_LINK_NOT_ACTIVE`.
- The list of changes has no expiry. At human pace it is small; revisit if the storage guard ever warns.
- The authorization text needs a legal review before the app opens to more people.
