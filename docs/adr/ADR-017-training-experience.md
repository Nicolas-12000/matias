# ADR-017: Training experience and routine age as engine inputs

- **Status:** proposed (not for v1.0)
- **Author:** Nicolás Alejandro García Pasmiño
- **Related:** ADR-011 (age bands), ADR-015 (engine proposals)

## Context

How fast someone progresses depends on how long they have trained, and a routine that has run for many weeks stalls more often than a new one. The engine today knows only the history stored in the app, so a person who trained for five years before installing it looks like a beginner.

What the sources say:

- The ACSM position stand on progression models separates novice, intermediate and advanced lifters by experience and recommends different frequency per level ([Progression models in resistance training, 2009](https://pubmed.ncbi.nlm.nih.gov/19204579/)).
- Gains slow as training advances, but the classification is inconsistent: reviews note the lack of consensus for determining training status and the risk of misclassifying people ([classification model](https://www.researchgate.net/profile/Evaldo-Junior-3/publication/349287497_Classification_and_Determination_Model_of_Resistance_Training_Status/links/6029329b299bf1cc26c4894e/Classification-and-Determination-Model-of-Resistance-Training-Status.pdf)). An update of the stand notes that experience had a minimal effect on strength and hypertrophy outcomes in earlier work, and that most evidence comes from inexperienced trainees ([PMC12965823](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823)).
- No source gives numbers that turn months of training into a threshold for a stall, a reset or a deload.

## Decision (proposed)

Two optional values typed by the user, both as month and year only:

| Value | Meaning | Where it lives |
| --- | --- | --- |
| `trainingSince` | When the person started lifting regularly, including before the app | `identity_users.training_since` (date, day always 1), next to the optional `birth_year` of ADR-011 |
| `startedOn` of a routine | When the person started following that routine, including before the app | `routines.started_on`, optional; defaults to the routine's creation date |

The app also knows what the data shows: first logged session and weeks logged. The engine uses the larger of the typed value and the logged history, so a missing field never makes things worse.

Derived inputs for the engine, never shown as a label to the person:

- `ExperienceBand`: `NOVICE`, `INTERMEDIATE`, `ADVANCED`, from months trained. Cut points are conventions of the app (starting values: under 6 months, under 24 months, 24 or more), not science.
- `routineWeeks`: weeks since `startedOn`.

Use:

1. **Parameters by band**, in the same table as the age bands of ADR-011 and ADR-015: stall window, minimum sessions for a stall, reset size, fatigue share. Every value **starts equal to the base value**, so nothing changes until usage data and a new ADR set different numbers.
2. **New routine, first weeks.** While `routineWeeks` is below `ADAPTATION_WEEKS` (starting value 3), the first sessions of an exercise do not count toward a stall.
3. **Old routine.** Past `ROUTINE_REVIEW_WEEKS` (starting value 12) with a stall at the same exercise, the staged stall handling of ADR-015 item 5 may go straight to suggesting a variation. Always a suggestion.
4. The engine still never lowers a weight without the user accepting it.

## Alternatives considered

- **Only the app history, no typed value.** Simplest and needs no new data, but misreads experienced people as beginners for months. Kept as the fallback when the field is empty.
- **Ask for a level (beginner, intermediate, advanced).** Rejected: classification is inconsistent and a label invites comparing oneself with others. Months of training is a fact the person knows.
- **Strength benchmarks (bench at 120 % of body mass).** Rejected: compares the person with external tables, against the project's rule.

## Consequences

- Two optional personal data fields (month and year only). Included in export and account deletion through `PersonalDataPort`; contract and migrations change before any code.
- `TargetContext` gets `experienceBand` and `routineWeeks`; tests need one case per band and for a missing value (behaves as today).
- Guides and README must say the thresholds are conventions, not research results.
- Requires `training_since` to travel through sync (`identity` is not syncable today), so either a small profile endpoint or a new sync entity; decided in the implementation ADR step.
