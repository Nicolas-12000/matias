# ADR-012: Coach access is a relationship between accounts, not a role

- **Status:** proposed (not for v1.0)
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A coach must see one athlete's data and edit the routine, while `ADMIN` must keep seeing no personal data. The product rules (linking flow, permissions, routes) are in [REQ-COACH](../product/requirements.md#coach-req-coach).

## Decision

Authorization for coaching comes from a **link between two accounts** (`coaching_links` in a new module `coaching`), not from a Cognito group or any claim in the token. A domain access policy decides whether the caller is the owner or the active coach of the owner. `owner_id` of the data never changes.

## Alternatives considered

- **A `COACH` role in the token.** Rejected: a role is global, so every coach would be able to ask for any athlete, and revoking would mean editing the identity provider.
- **Copy the athlete's data into the coach's account.** Rejected: duplicates health data and breaks "one owner per row".

## Consequences

- The rule "nobody sees another person's data" changes in one place, the access policy. It needs the most tests (permission matrix rows for active, pending and revoked).
- The coach reads through the same cursor `pull`, filtered by the policy, so no new read path is added.
- Schedule after the permission matrix exists. Not in v1.0.
