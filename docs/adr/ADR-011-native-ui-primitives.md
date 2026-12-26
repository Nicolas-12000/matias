# ADR-011: Native UI primitives before libraries

- **Status:** accepted (approved by the owner on 2026-12-25)
- **Date:** 2026-12-21
- **Author:** Nicolás Alejandro García Pasmiño

## Context

The app shell must stay small and run under a strict CSP without `'unsafe-inline'` styles (ADR-010). Radix dialogs lock scrolling with a library that inserts a `<style>` element at run time, which that policy blocks.

## Decision

- Sheets and dialogs use the native `<dialog>` element: focus containment, Escape and top layer come from the browser.
- Animation uses CSS and the View Transitions API. Motion is added only for an effect they cannot do.
- New runtime dependencies: `dexie-react-hooks` (`useLiveQuery`) and `@phosphor-icons/react` (icons imported one by one).
- New development dependencies: Playwright, axe and Storybook.

## Alternatives considered

- Radix with a nonce: a static export has no per-request nonce.
- Relaxing `style-src`: weakens the policy for every page.

## Consequences

- Less JavaScript and no CSP exception.
- Any primitive the platform lacks (for example, an accessible combobox) needs its own evaluation.
