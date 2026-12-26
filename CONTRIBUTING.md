# Contributing

Contributions are welcome. There is nothing to sign.

**By opening a pull request, you agree to the [Contributor License Agreement](CLA.md).** In short: you keep the copyright of your work, and you give the author the right to use, modify and relicense it, including under commercial terms. Do not contribute if you do not agree.

## Before you start

- Run the project with the [README](README.md#run-it-locally).
- Look for the rule in the [requirements](docs/product/requirements.md) and for the reason in the [ADRs](docs/adr/README.md). A new dependency, service or pattern needs an ADR accepted first, so open an issue before writing the code.

## The change

- Work in this order: documentation, test, code.
- Keep each pull request small and focused.
- Code, commits and documentation are in English; comments in the code are in Spanish.
- Texts people read live only in `frontend/packages/i18n`, and visual values only in `frontend/packages/design-tokens`.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org/), for example `fix(web): keep read notices after signing out`.
- Do not remove or change copyright notices, SPDX headers or the author credit (see [LICENSE](LICENSE)).

## The checks

```bash
cd api && ./mvnw verify
cd frontend && pnpm lint && pnpm typecheck && pnpm test
cd frontend && pnpm build:e2e && pnpm e2e
```

Found a vulnerability? Follow [SECURITY.md](SECURITY.md) instead of opening an issue.
