# M.A.T.I.A.S.

**Monitor de Avance para Tu Intensidad, Aproximaciones y Series**

An offline-first strength training app. It logs your sets, suggests how much weight to lift next, calculates your warm-up sets, and warns you when something drifts from the plan.

> **Status:** in development (phase 0, foundations). Nothing here is deployed yet. The sections below describe what is being built and how.

## Why it exists

Most training apps are either a spreadsheet with a nicer skin or a social network with a logger attached. M.A.T.I.A.S. does one job: **help you progress in the gym, with or without signal.**

- It is built for real daily use by two people first.
- It is also an engineering case study: every decision has a written trade-off.
- It can open to more users later without a redesign.

The app is named after Matías, a white toy poodle. His portrait is the brand.

## What it does

- **Log a set in one tap.** The app pre-fills the suggested weight and reps. Correcting a value costs at most two more taps.
- **Suggests your next load.** It uses double progression: add reps inside a range, then add weight. Fatigue is expected, so each set has its own target.
- **Two set schemes.** `STRAIGHT` (same weight every set) and `TOP_SET_BACKOFF` (heaviest set first, then a percentage drop).
- **Calculates warm-up sets.** Based on your working weight and the real weights available on your machine.
- **Warns without blocking.** Below the rep range, missing sets, stalls, ready to increase. Alerts never stop you from logging.
- **Understands your body phase.** In a cut, holding your weights while body weight drops counts as progress, not a stall.
- **Handles real life.** Timed exercises, one-sided exercises, assisted exercises, pauses, and deload weeks.
- **Rests are part of the plan.** Streaks count completed weeks, never consecutive days.
- **Works with no connection.** Everything is saved on your phone first and synced later.

## How it works

```text
 Phone (PWA)                                        Cloud (AWS)
┌─────────────────────────────┐                ┌────────────────────────────┐
│ Next.js static export       │                │ Lambda (Java 21, SnapStart)│
│ Training engine (pure TS)   │   batched      │ Spring Boot + Modulith     │
│ IndexedDB  ←→  outbox       │ ───── sync ──→ │ Aurora DSQL (PostgreSQL)   │
│ Service worker (offline)    │ ←──── pull ─── │ Cognito (OIDC login)       │
└─────────────────────────────┘                └────────────────────────────┘
```

- **The engine runs on the phone.** Suggestions, alerts and warm-ups are pure, deterministic TypeScript functions. They work offline and are tested with property-based tests.
- **Sync is an outbox.** Every change is stored locally with a unique operation id. The server applies each operation once, so retries never duplicate data.
- **The API is contract-first.** `contracts/openapi.yaml` is the single source of truth for HTTP. The TypeScript client is generated from it.
- **Errors have two faces.** Logs are technical and in English. Users see a friendly Spanish message and a support code that links both.

## Tech stack

| Area | Tools |
| --- | --- |
| Web | Next.js (static export), React, TypeScript `strict`, Serwist, Dexie, Zod, Tailwind CSS |
| Engine | Pure TypeScript, Vitest, fast-check |
| API | Java 21, Spring Boot, Spring Modulith, Spring Security (JWT), `JdbcClient` (no ORM) |
| Data | Aurora DSQL in production, PostgreSQL locally |
| Auth | Amazon Cognito, standard OIDC with PKCE |
| Tests | JUnit 5, ArchUnit, Testcontainers, Playwright, k6 |
| Infra | Terraform, GitHub Actions (OIDC), Lambda, EventBridge Scheduler, Amplify Hosting |

## Design goals

- **Costs $0 per month.** The architecture stays inside the AWS always-free tier. An hourly guard measures usage and shuts the API down at 80% of any limit, and billing alarms are the last safety net.
- **Offline first.** No action in the gym depends on the network.
- **Secure by default.** The owner of every row comes from the token, never from the request body. Burst blocking, strict validation, parameterized SQL only, and least-privilege database roles.
- **Portable.** Domain code has no cloud SDKs. The same JAR runs on Lambda or as a normal HTTP server, so the whole stack runs locally without an AWS account.
- **Test-driven.** Tests come first, and architecture rules are enforced in CI.

## Repository layout

```text
matias/
├── api/            Java API (Spring Modulith: one module per business area)
├── frontend/       Next.js app and the pnpm workspace
│   └── packages/   engine, api-client, design-tokens, i18n
├── contracts/      OpenAPI contract (planned)
├── infra/          Terraform and scripts (planned)
└── docs/           ADRs, error catalog and runbook (see docs/README.md)
```

API modules: `identity`, `catalog`, `routines`, `training`, `body`, `sync`, `notifications`. Each one exposes only its `api` package to the others and follows the same layers: `api`, `domain`, `application`, `infrastructure`.

## Getting started

Requirements: Java 21, Node.js, pnpm.

```bash
# API
cd api
./mvnw spring-boot:run

# Web
cd frontend
pnpm install
pnpm dev
```

A one-command local environment (`docker compose up`: PostgreSQL, API, web and a test OIDC issuer) is planned for phase 0.

## Roadmap

| Phase | Goal |
| --- | --- |
| 0. Foundations | Monorepo, CI, local environment, AWS budgets and guards, Terraform |
| 1. Offline core | Full engine, routines, logging, alerts, warm-ups. All local |
| 2. Account and sync | Login, API, database, outbox sync, permissions, load tests |
| 3. Alerts and body | Daily notification, body weight, muscle progress, public routines |
| 4. Public site | Landing page, guides, SEO, case study with cold-start and cost numbers |

## Licencia

Código disponible, no comercial (no es *open source*). Puedes leerlo, estudiarlo, usarlo de forma personal y aportar. Cualquier uso comercial requiere una licencia aparte.

- [LICENSE](LICENSE): PolyForm Noncommercial 1.0.0 con términos adicionales de atribución.
- [COMMERCIAL.md](COMMERCIAL.md): qué es gratis y qué necesita licencia comercial.
- [CLA.md](CLA.md): acuerdo que aceptan quienes aportan código (basta con abrir el PR).
