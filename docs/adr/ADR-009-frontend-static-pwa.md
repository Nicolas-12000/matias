# ADR-009: Frontend: static export, PWA, minimal data and safe caching

- **Status:** accepted; the service-worker tooling and the offline token strategy are open (see below)
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The priorities are, in order: spend as few resources as possible, then security, and never restrict the user. The web is public (landing, guides) and also the installed PWA.

## Decision

- Next.js with `output: 'export'` (no server rendering): public pages are static HTML for SEO; `/app/*` is the PWA and is `noindex`.
- React, TypeScript `strict`, Zod for every external input, Dexie for IndexedDB, Serwist for the service worker, pnpm workspaces. No data-fetching or state library unless a real need appears.
- **Minimum data:** screens read from IndexedDB (ADR-001); the network only moves the outbox and deltas. Requests happen on open, after batching writes, and when the network returns; never by polling or on route change.
- **Pagination and reuse:** public routines load 50 at a time as summaries; details load on first expand; fetched pages stay in an in-memory map so going back or expanding again does not request again. Local history is queried by index ranges and rendered in windows. Heavy statistics run incrementally in a Web Worker.
- **Caching rules:** the service worker caches only the hashed static build. `/v1/*` and OIDC requests are network-only. The API sends `no-store` (ADR-007). The IndexedDB database is per user and is deleted on logout; the user is warned if the outbox is not empty. No tokens in IndexedDB or localStorage.
- Strict CSP and security headers set on the host (static export cannot use Next `headers()`); no third-party scripts; every server response is validated with Zod before it is stored.
- Budgets: landing under 500 KB on first load; Lighthouse at least 90 in the four categories; Core Web Vitals LCP under 2.5 s, INP under 200 ms, CLS under 0.1.
- Colors, sizes and motion come only from `packages/design-tokens`; text only from `packages/i18n`; mobile-first for one-hand use.
- Public site: routes and folders in English (`/about`, `/guides`, `/changelog`, `/privacy`), JSON-LD, generated sitemap and robots, no third-party analytics. A manual "reserved mode" build replaces the public pages with a minimal sign-in page if the hosting quota nears its limit.

## Open points (need their own ADR before code)

1. Serwist with Next 16 and static export: `@serwist/turbopack` serves the worker from a route handler, which static export does not support, so the build path must be chosen in a spike.
2. How a session survives an offline restart without storing a refresh token in the browser.

## Alternatives considered

- Server-side rendering: needs a server, against ADR-002.
- A client data-fetching library: the sync client is the only network path, so it adds weight without a use.

## Consequences

- The frontend is the largest remaining work: the engine and the generated API client are still empty.
- The host must provide headers (CSP and others); this must be verified for Amplify.
