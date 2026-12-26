# ADR-008: Web Push with the JDK only and no payload

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The daily reminder (US-11) needs Web Push with VAPID (RFC 8292). The usual Java route is a library (`web-push`) that brings BouncyCastle: a large jar, slower cold start with SnapStart, more supply-chain surface, all for one notification a day per person. The project rule is no new dependency without a reason.

Two things make a library unnecessary:

- VAPID needs only an ES256 signed token and two headers. The JDK signs ES256 directly (`SHA256withECDSAinP1363Format`) and `HttpClient` sends the request.
- Encrypting a payload (RFC 8291) is the part that needs real cryptography code. The app does not need it: the service worker already has the routine in IndexedDB, so it builds "Hoy toca Lower B" or "Hoy descansas" from local data, in Spanish, from the i18n catalog.

## Decision

- Send **pushes without payload**. The server decides only whether to wake the phone (the person has a plan today); the service worker decides what to show from local data.
- Sign VAPID with the JDK. No library, no BouncyCastle.
- Keys (`MATIAS_VAPID_PUBLIC_KEY`, `MATIAS_VAPID_PRIVATE_KEY`, `MATIAS_VAPID_SUBJECT`) come from configuration; in AWS the values live in SSM. Without a private key the app keeps a logging sender, so local development needs nothing.
- `404` and `410` from the push service remove the subscription.

## Alternatives considered

- **`web-push` library.** Works and is maintained, but adds BouncyCastle and weight for features not needed here. It is the choice if encrypted payloads are ever required.
- **Hand-written payload encryption.** Rejected: security-critical code with no benefit while the payload is not needed.

## Consequences

- Better privacy: the push service sees no workout data, only a wake-up.
- The service worker must show a notification on every push (a browser rule), so the web must always have a fallback text when local data is missing.
- Subscriptions still store `p256dh` and `auth` (the standard browser subscription gives them). They are unused today; dropping them is a later data-minimization change.
- If a future feature needs a payload, a new ADR replaces this one.
