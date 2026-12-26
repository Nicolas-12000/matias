# ADR-010: Host headers and a strict CSP with script hashes

- **Status:** accepted
- **Date:** 2026-12-17 (host format updated on 2026-12-25)
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A static export cannot use the Next.js `headers()` option, and it cannot use per-request nonces. Next.js still writes inline scripts (the page payload) into every HTML file. A Content Security Policy without `unsafe-inline` for scripts needs a hash of each inline script, known only after the build.

## Decision

- After the build, `frontend/scripts/security-headers.mjs` hashes every inline script in the exported HTML (sha-256) and writes the headers to `_headers`, the format of Cloudflare Pages and Netlify. `frontend/scripts/amplify-bundle.mjs` packs the site for Amplify Hosting, and the local server of the E2E suite reads that package, so the tests run against the headers that are published.
- Policy: `default-src 'self'`, `script-src 'self'` plus the hashes (no `unsafe-inline`, no `unsafe-eval`), `style-src 'self'` with `unsafe-inline` only for style attributes, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, and `connect-src` limited to the site, the API origin and the identity provider issuer (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_AUTH_URL`).
- Other headers: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy: same-origin`.
- Caching: `/_next/static/*` is immutable for one year; `sw.js` is `no-cache` (ADR-009).
- Next.js `experimental.sri` adds an integrity hash to every external script.
- Amplify format: the new Amplify Hosting (`aws amplifygen3`) ignores `customHttp.yml`. It takes a prebuilt `.amplify` folder with the files in `static/` and a `deployment-manifest.json`, whose routes set the headers, map each clean URL (`/app/progress`) to its HTML file and send every other path to `404.html`. We write that manifest ourselves because the official Next.js adapter gives a static export no security headers and no clean URLs.
- On Amplify each page carries only the hashes of its own scripts. All the pages together need about 240 hashes (12 KB), too much for a header sent with every response. `_headers` keeps the single policy.
- Everything outside `/_next/static/*` is `no-cache` on Amplify: a page cached from an older build would not match the hashes of the new policy.
- A test checks that every inline script is hashed once, that the policy has no `unsafe-inline` or `unsafe-eval` for scripts and that each page gets its own policy, by its clean URL and by the `.html` name that the service worker stores. The E2E suite runs in a real browser with that policy.

## Alternatives considered

- `script-src 'unsafe-inline'`: simple and weak; it would make the CSP useless against injected scripts.
- Nonces: need a server per request, impossible on a static host.
- A CDN layer that adds headers: a service that ADR-002 does not allow without its own decision.

## Consequences

- The header files depend on the build output, so they are generated on every build and never edited by hand.
- A new page adds its own route and policy on Amplify, and its hashes to the single policy of `_headers`. Moving to a host that reads `_headers` first needs to check its header size limit.
- The Amplify folder is checked with the official schema and local emulator. The first deployment confirmed on AWS that the home page sends the policy and the other headers and that an unknown path answers with status 404, which the emulator ignores.
- Moving to another host only requires the matching format of the same generated policy.
