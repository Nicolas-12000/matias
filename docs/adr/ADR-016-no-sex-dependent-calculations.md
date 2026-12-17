# ADR-016: No calculation depends on sex

- **Status:** proposed
- **Author:** Nicolás Alejandro García Pasmiño

## Context

An audit of the code, the contract, the migrations and the docs found no calculation, field or threshold that depends on sex or gender. The engine uses only the person's own history (double progression), body weight and, after ADR-011, an optional age band. The question is whether that should change.

What the evidence says:

- Young and middle-aged adults: similar gains in muscle size and lower-body strength between sexes, with a larger relative upper-body strength gain in women ([Roberts et al., 2020 meta-analysis](https://pubmed.ncbi.nlm.nih.gov/32218059/)).
- Older adults: men gain more absolute strength, women more relative lower-body strength, with no difference in relative muscle size ([Jones et al., 2021](https://doi.org/10.1007/s40279-020-01388-4); [2023 update](https://pubmed.ncbi.nlm.nih.gov/37507092/)). Conclusions depend on whether results are absolute or relative.
- Fatigue and recovery: a scoping review suggests women may fatigue less, but stronger people fatigue more regardless of sex, so relative training stress may matter more than sex ([PMC12421175](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421175)).
- Menstrual cycle: an umbrella review found no influence on acute strength or adaptations ([PMC10076834](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10076834/)); a 2024 meta-analysis found a medium effect on isometric maximal strength in the late follicular phase ([PMC10818650](https://pmc.ncbi.nlm.nih.gov/articles/PMC10818650)). Methods for verifying the phase are inconsistent. No study shows that phase-based programming beats standard programming.
- No source gives numbers per sex for loads, rep ranges, reset size or deload timing.

## Decision

- **No sex or gender field is collected and no rule depends on it.** The app compares a person only with their own history, so absolute differences between people never enter a formula.
- Estimated 1RM (Epley), the allometric exponent (ADR-015) and relative strength are the same for everyone and are only compared within one exercise over time.
- No menstrual cycle tracking or cycle-based adjustment. It is personal health data with weak and mixed evidence, and the app already adapts to each person's results.
- If a rule ever needs sex (for example a body-fat range), it needs a new ADR, an optional field and a data-protection review.

## Consequences

- Less personal data, nothing to protect or explain, and no risk of excluding anyone.
- Thresholds of ADR-011 and ADR-015 stay equal for everyone except by age band, where values start equal to base.
- Guides must say that the app does not judge strength against other people or tables.
