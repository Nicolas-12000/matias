# ADR-015: Engine improvements: strength metrics, worsening, staged stall handling and fatigue signals

- **Status:** proposed (the owner picks which items enter v1.0; see "Decision needed")
- **Author:** Nicolás Alejandro García Pasmiño
- **Related:** ADR-011 (age bands)

## Context

The engine (`packages/engine`) applies double progression: first time, return after 14 days or more (90 %), deload week, raise the weight when every set reaches the ceiling, stall after 3 sessions, otherwise +1 rep per set based on the same set last time. Gaps found:

1. During a cut, absolute strength and simple relative strength (lift ÷ body weight) both mislead: the first falls, the second overstates.
2. After a weight increase that fails, the engine keeps asking for the same weight.
3. Large machine jumps (for example 10 kg per step) can be impossible within the rep range.
4. A stall (no change) and a worsening (drop at the same weight) are treated alike.
5. A stall has one answer only. There is no staged response.
6. There is no signal for general fatigue, and no use of the person's own habitual in-set rep drop.

The app does not use RIR or RPE and does not measure body fat. It never claims muscle gain or fat loss.

## Decision (proposed rules)

Everything is computed from the person's own history, never from external tables. The engine never lowers a weight without the user accepting it: resets and deloads are suggestions confirmed with one tap.

### 1. Three strength numbers and a verdict by phase

| Number | Formula | Use |
| --- | --- | --- |
| Absolute strength | estimated 1RM of the effective load | Main in `BULK` and `MAINTAIN` |
| Simple relative | 1RM ÷ body weight (7-day average) | Shown, never the verdict |
| Adjusted relative | 1RM ÷ body weight^`ALLOMETRIC_EXPONENT` | Main in `CUT` |

Verdict: `CUT` is positive when adjusted relative strength holds or rises. `BULK` flags body weight rising while absolute strength does not. `MAINTAIN` or no phase looks at absolute strength.

Worked example: body weight 100 → 70 kg, bench 70 → 60 kg: absolute −14 %, simple relative +22 %, adjusted (exponent 0.67) +9 %.

`ALLOMETRIC_EXPONENT` = 0.67 is a **convention**, not a constant of nature. Geometric similarity gives 0.67 ([Vanderburgh](https://hrcak.srce.hr/file/43521)). World-record data gives about 0.64 to 0.65 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/18172672/)), and other samples give lower or higher values by lift and population ([SCU comparison](https://researchportal.scu.edu.au/esploro/outputs/journalArticle/A-comparison-of-ratio-and-allometric/991012821098802368), [NSCA](https://www.nsca.com/education/articles/kinetic-select/normalizing-fitness-data/), [Penn State](https://pure.psu.edu/en/publications/methodological-report-the-appropriate-scaling-of-weightlifting-pe/)). Body composition also matters. The value lives in `thresholds.ts` and is only compared within one exercise over time.

### 2. Failed jump rollback

After an `INCREASE`, if half or more of the sets fall under `min` in two sessions in a row, suggest the previous ladder step. New `TargetReason`: `ROLLBACK`.

### 3. Big-jump check

Before suggesting `INCREASE`, estimate the reps at the next step from the 1RM. If the estimate is below `min`, suggest working 1 or 2 reps past the ceiling first, or increase only the top set in `TOP_SET_BACKOFF`. New `TargetReason`: `EXTEND_RANGE`.

### 4. Worsening is not stalling

Performance drops two sessions in a row at the same weight → `WORSENING`, handled sooner than a stall. New `AlertCode`: `WORSENING`.

### 5. Staged stall handling

1. First stall: `HOLD` (current behavior).
2. Next: suggest a reset of one ladder step (`STALL_RESET_PERCENT`, default 10 %, rounded to the ladder) and rebuild.
3. Two stalls after a reset: suggest another rep range or a variation. Never automatic.

The reset size is a coaching convention. A practitioner source resets 5 % under 40 years old and 10 % over 40 after a long layoff ([Starting Strength](https://mail.startingstrength.com/article/the-reset-why-and-how)), and warns that repeated resets that fail at the same place need a different change ([Lifetime Novice](https://deepsquatsshallowthoughts.substack.com/p/rethinking-the-re-set)). It is not a study result.

### 6. General fatigue and deload suggestion

If `FATIGUE_STALLED_SHARE` (default 0.35) or more of the exercises done in the week are stalled or worsening, suggest a full deload week. It is a suggestion, not a switch. The consensus on deloading is a definition and design principles, with no fixed numbers; a practical guide says deloads are commonly planned every 4 to 8 weeks ([Bell et al. 2023, Delphi](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/); [practical guide](https://shura.shu.ac.uk/35313/)).

### 7. In-session drop against the person's own average

Compare today's rep drop between the first and last set with the median drop of the last sessions for that exercise (for example usual 20 %, today 35 %). A large excess means "keep the weight today", never "lower it". Evidence is on velocity loss, not reps: 20 % and 40 % thresholds gave similar strength gains, with less fatigue at 20 % and a tendency to favor hypertrophy at 40 % ([2023 RCT](https://pubmed.ncbi.nlm.nih.gov/36754062/), [PMC9012837](https://pmc.ncbi.nlm.nih.gov/articles/PMC9012837), [Springer 2022](https://link.springer.com/content/pdf/10.1007/s00421-022-04925-3.pdf)). Using rep drop as a proxy is an app convention.

### 8. Stall by time window

Today a stall needs 3 sessions. With one session per week that is 3 weeks, with three per week it is one week. Replace it with: best estimated 1RM of the last `STALL_WINDOW_DAYS` (default 21) without improvement, and at least `STALL_MIN_SESSIONS` (default 3) sessions in that window.

### 9. Optional one-tap pre-workout check (decision for the owner)

"Bien / Normal / Cansado". Ignorable, stored locally, not RIR or RPE. "Cansado" means the engine does not suggest increasing that day. Off by default if adopted.

## Age bands (ADR-011)

Parameters that depend on recovery move into the `AgeBand` table of ADR-011, next to `RETURN_LOAD_FACTOR`:

| Parameter | Base value | By band |
| --- | --- | --- |
| `STALL_RESET_PERCENT` | 10 | Same as base for `UNDER_40`, `FROM_40`, `FROM_60` |
| `STALL_WINDOW_DAYS` and `STALL_MIN_SESSIONS` | 21 and 3 | Same |
| `FATIGUE_STALLED_SHARE` | 0.35 | Same |
| In-session drop excess (`DROP_EXCESS_POINTS`) | 15 points | Same |
| Deload suggestion interval | 6 weeks | Same |

Every value starts **equal to the base**, so nothing changes until usage data and a new ADR set different numbers. Older adults recover slower after single sessions, but this is poorly mapped ([2023 scoping review](https://link.springer.com/10.1186/s40798-023-00597-1)), and no study gives per-age numbers ([2024 review](https://pubmed.ncbi.nlm.nih.gov/38128241/), [recovery review](https://pubmed.ncbi.nlm.nih.gov/38689583/)). `ALLOMETRIC_EXPONENT` does not depend on age. The numbers above are app conventions, not science, and the README and guides must say so.

## Alternatives considered

- **Machine learning for fatigue.** Rejected: needs data the app does not have, hard to explain, against "simple and easy to change".
- **RIR or RPE after every set.** Rejected: out of scope since the first version and it adds taps in the gym.
- **Lowering weights automatically.** Rejected: the user decides; the engine only suggests.

## Consequences

- `TargetReason` gains `ROLLBACK` and `EXTEND_RANGE`; `AlertCode` gains `WORSENING`, `FATIGUE_DELOAD_SUGGESTED` and `STALL_RESET_SUGGESTED`. Texts go in `packages/i18n` with the neutral tone of the existing alerts.
- `TargetContext` gets `ageBand` (from ADR-011) and optionally `readiness`.
- Tests first: one case per rule and per band in the engine case table, plus properties (a rollback never goes below the lowest step; no suggestion lowers weight without a `reason` of `RETURN_AFTER_BREAK`, `ROLLBACK` or a confirmed reset).
- Benchmarks keep the budgets: `suggestNextTarget` under 2 ms over a 5-year history. The fatigue signals are computed over the last sessions only (O(n) in the window).
- No server change: this is engine and UI only. No new data is stored except the optional readiness value, which stays local.

## Decision needed

The owner chooses which of the nine items enter v1.0 and whether to adopt item 9. Until then the engine implements the current rules only.
