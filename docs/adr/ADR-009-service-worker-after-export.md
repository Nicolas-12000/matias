# ADR-009: Service worker built after the static export

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The web is a static export (ADR-007). The Serwist integrations for Next.js either serve the service worker from a route handler, which a static export does not support, or require the webpack build. The service worker must precache the static build, keep every API and login request out of any cache, and never take over a session without the person's consent.

## Decision

- The service worker source lives in `frontend/sw/sw.ts`, outside the Next.js app. After `next build`, a script bundles it with esbuild and Serwist's `injectManifest` writes the list of exported files into it (`out/sw.js`). No change of bundler.
- Only the hashed static build is precached. `/v1/*` and `/oidc/*` use a `NetworkOnly` strategy; there is no runtime cache for any other URL.
- No automatic `skipWaiting` and no `clientsClaim`: a new version waits until the app is reopened or the person accepts the update, which sends a `SKIP_WAITING` message.
- `sw.js` is served with `Cache-Control: no-cache` (ADR-010) so an old worker is never stuck.
- A test builds a fixture export and checks that the manifest contains the static files, that `_headers` is not precached and that the network-only routes exist. A real browser check confirms that the build opens offline.

## Alternatives considered

- `@serwist/next` with the webpack build: ties the project to webpack and leaves Turbopack, the default of Next.js 16.
- `@serwist/turbopack`: serves the worker from a route handler, which does not work with `output: 'export'`.
- Hand-written worker without Serwist: more code to maintain for precache versioning and cleanup.

## Consequences

- The worker is compiled by a second step of `pnpm build`, so a static build without that step has no offline support.
- Offline pages are found by clean URL (`/about`), the form a static host serves; a URL with a trailing slash is not matched.
- Dependencies added: `serwist`, `@serwist/build` and `esbuild` (build time).
- The worker is registered only inside `/app`, so reading the public site never downloads the app. Files nobody needs offline (polyfills for browsers without modules, non-Latin fonts, the social image) are left out of the precache, and links do not prefetch pages: on static hosting every request counts against the monthly allowance (ADR-002).
