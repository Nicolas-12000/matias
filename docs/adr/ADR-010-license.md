# ADR-010: Project license

- **Status:** accepted
- **Author:** Nicolás Alejandro García Pasmiño

## Context

M.A.T.I.A.S. is a product, a portfolio piece and a possible business. The code must be readable and studyable, but nobody else may sell it or offer it to their own customers (for example a gym) without permission. The author's credit must also survive in forks.

## Decision

Use the **PolyForm Noncommercial License 1.0.0**, official text unmodified, plus a section of **additional terms** at the end of `LICENSE`:

- **Attribution:** anyone who distributes or publishes the software must show the author's credit on a visible screen and keep the copyright notices.
- **Businesses:** use by a business or professional to serve their own clients is not noncommercial, even if free.
- **Commercial licenses:** only the author may sell them.
- **Name and logo:** not licensed (see `TRADEMARK.md`).
- Contributors accept a **CLA** (`CLA.md`) that lets the author relicense the contribution. Acceptance is implicit by opening the pull request (no bot, no signature), so as not to discourage helpers; `CONTRIBUTING.md` and the PR template reinforce it. It is harder to prove than a signature: if the project grows or becomes a business, move to a signing bot.

Source files carry an SPDX header with `LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution`. `package.json` uses `SEE LICENSE IN LICENSE` because npm does not accept `LicenseRef-` in that field.

Protection is reinforced by `CODEOWNERS` (only the author approves legal files) and a `license-guard` workflow that fails if the notice, the SPDX header or the credit on the "About" screen is missing.

## Alternatives considered

- **MIT / Apache 2.0:** allow selling and do not require on-screen credit.
- **AGPL:** allows selling, and a competitor could offer the service if they publish their changes.
- **BSL:** the code becomes open over time, the opposite of the goal.

## Consequences

- The project is "source available, noncommercial". It is not called *open source*.
- PolyForm Noncommercial also allows use by charitable, educational, public research and government organizations. The "Businesses" clause only clarifies the business case.
- **Non-standard additional terms: review by an intellectual-property lawyer before any commercial use.**
