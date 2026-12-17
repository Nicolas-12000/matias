# ADR-011: Age bands for recovery parameters

- **Status:** proposed (not for v1.0)
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Two users of different ages do not lift the same loads. The app already handles this: every target comes from the user's own history (double progression), so no age input is needed to compute loads. Age can still change how fast someone recovers.

Evidence is weak on numbers. Older adults show a smaller muscle growth response ([2020 meta-analysis](https://pubmed.ncbi.nlm.nih.gov/32948100/)) and higher volume gives larger strength gains ([2024 review](https://pubmed.ncbi.nlm.nih.gov/38128241/)). No source gives a factor per age.

## Decision

- Add an optional `birth_year` to `identity_users`. Store the year only.
- Derive an `AgeBand`: `UNDER_40`, `FROM_40`, `FROM_60`.
- Move three thresholds in `packages/engine/src/thresholds.ts` into a table by band: `RETURN_LOAD_FACTOR`, the number of sessions that count as a stall, and the deload suggestion interval.
- Every value starts equal to today's value. Behavior does not change until a later ADR sets different values from usage data.
- The app never compares a user with another person or with external tables.

- ADR-015 adds more recovery parameters to the same band table (stall reset size, stall window, fatigue share, deload interval). They also start equal to the base value.

## Consequences

- No new risk for users who skip the field.
- The engine gets one more input (`ageBand`) in `TargetContext`. Tests need one case per band.
- The numbers per band are conventions of the app, not science. The README and guides must say so.

## Height and body composition

- Height is not collected. No rule uses it: weekly weight change is a percent of body weight and relative strength divides by body weight.
- The app does not compute BMI. Without body fat, BMI misreads muscular people.
- A scale cannot tell fat from muscle. Phase alerts therefore need a strength signal too (`FAST_LOSS_WITH_STRENGTH_DROP`). Revisit height only if a rule needs it, with a new ADR.
