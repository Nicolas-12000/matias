# Web app

The M.A.T.I.A.S. site and PWA: a static Next.js export that keeps everything on the device first. The whole project is described in the [main README](../README.md) and the [architecture page](../docs/architecture.md).

| Folder | What it holds |
| --- | --- |
| `src/` | Screens, components and hooks |
| `packages/` | `engine`, `local-db`, `api-client`, `design-tokens` and `i18n`, none of them with screens |
| `sw/` | Service worker |
| `e2e/` | Playwright and accessibility tests |
| `scripts/` | Build steps and local tools |

| Command | What it does |
| --- | --- |
| `pnpm dev` | The app without accounts, at `localhost:3000` |
| `pnpm dev:accounts` | The same with test accounts; needs the containers of the [runbook](../docs/runbook.md) |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | Checks before a pull request |
| `pnpm build:e2e && pnpm e2e` | Production build and its end-to-end tests |

Texts people read live only in `packages/i18n`, and colours, sizes and motion only in `packages/design-tokens`.
