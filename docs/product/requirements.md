# Requirements

Rules and limits the system respects. Stories: [user-stories.md](user-stories.md).

## Daily reminder (REQ-PUSH)

Story: US-11. Architecture decision: [ADR-015](../adr/ADR-015-web-push-without-library.md).
- REQ-PUSH-1: the job runs every hour and wakes only people whose chosen local hour matches and who have a plan for today.
- REQ-PUSH-2: the push carries no payload. The service worker builds the Spanish text ("Hoy toca …" or "Hoy descansas") from local data and the i18n catalog, and shows a generic text if local data is missing.
- REQ-PUSH-3: a subscription is only accepted for an allow-listed push-service host over HTTPS (protection against SSRF). A `404` or `410` on send deletes it.
- REQ-PUSH-4: without VAPID keys configured the API only logs; it never fails to start.

## Data policy consent (REQ-CONSENT)

Story: US-12 (Ley 1581 de 2012).
- REQ-CONSENT-1: the person accepts the current data policy once, from the app, right after the first sign-in. `GET /v1/me` says whether they accepted and which version is required (`consent.requiredVersion`).
- REQ-CONSENT-2: `PUT /v1/me/consent` with `{"version": "<required version>"}` stores the version and the time. It is idempotent: repeating it leaves the same result. A version other than the required one is `422 VALIDATION_FAILED`.
- REQ-CONSENT-3: until the person accepts the required version, every `/v1/**` route except health, `GET /v1/me` and `/v1/me/**` answers `403 CONSENT_REQUIRED`. Export and account deletion never depend on consent.
- REQ-CONSENT-4: publishing a new policy means changing the required version (`MATIAS_CONSENT_VERSION`); everyone is asked again. An empty value turns the check off (tests only).
- REQ-CONSENT-5: the acceptance is cached in memory per instance, like the user id, so the check costs no database query after the first request.
