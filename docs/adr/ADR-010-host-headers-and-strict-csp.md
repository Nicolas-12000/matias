# ADR-010: Host headers and a strict CSP with script hashes

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

A static export cannot use the Next.js `headers()` option, and it cannot use per-request nonces. Next.js still writes inline scripts (the page payload) into every HTML file. A Content Security Policy without `unsafe-inline` for scripts needs a hash of each inline script, known only after the build.

## Decision

- After the build, `frontend/scripts/security-headers.mjs` hashes every inline script in the exported HTML (sha-256) and writes the headers for the host: `customHttp.yml` for Amplify Hosting and `_headers` for Cloudflare Pages and Netlify. The policy is the same in both.
- Policy: `default-src 'self'`, `script-src 'self'` plus the hashes (no `unsafe-inline`, no `unsafe-eval`), `style-src 'self'` with `unsafe-inline` only for style attributes, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, and `connect-src` limited to the site, the API origin and the identity provider issuer (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_OIDC_ISSUER`).
- Other headers: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` and `Cross-Origin-Opener-Policy: same-origin`.
- Caching: `/_next/static/*` is immutable for one year; `sw.js` is `no-cache` (ADR-009).
- Next.js `experimental.sri` adds an integrity hash to every external script.
- Amplify format (checked in the Amplify Hosting documentation): a `customHeaders` list of `pattern` and `headers` entries with `key` and `value`, saved as `customHttp.yml` and deployed with the build artifacts. Amplify applies `Cache-Control` custom headers only to successful responses.
- A test checks that every inline script is hashed once, that the policy has no `unsafe-inline` or `unsafe-eval` for scripts and that both files carry the same policy. A real browser run with the generated policy produced no violations.

## Alternatives considered

- `script-src 'unsafe-inline'`: simple and weak; it would make the CSP useless against injected scripts.
- Nonces: need a server per request, impossible on a static host.
- A CDN layer that adds headers: a service that ADR-002 does not allow without its own decision.

## Consequences

- The header files depend on the build output, so they are generated on every build and never edited by hand.
- A new page adds its inline-script hashes to one shared policy. If the list becomes too long, rules per path replace the single policy.
- Moving to another host only requires the matching format of the same generated policy.
