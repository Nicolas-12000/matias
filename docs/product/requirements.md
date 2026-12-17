# Requirements

Rules and limits the system must respect. Training-engine numbers in this file are **conventions of the app, not research results**, unless a source is cited. Every value that depends on a band starts equal to the base value, so nothing changes until usage data justifies it. Stories: [user-stories.md](user-stories.md).

## Engine: proposed improvements (REQ-ENG)

Status: **proposed**; the owner picks which enter v1.0. Principles: everything comes from the person's own history; the engine never lowers a weight unless the user accepts it (resets and deloads are one-tap suggestions); no RIR or RPE; the app never claims muscle gain or fat loss. Stories: US-03, US-05, US-06.

| ID | Requirement | New codes |
| --- | --- | --- |
| REQ-ENG-1 | Show three strength numbers: absolute (estimated 1RM), simple relative (1RM ÷ body weight) and adjusted relative (1RM ÷ body weight^`ALLOMETRIC_EXPONENT`, 0.67). Verdict by phase: `CUT` looks at the adjusted one, `BULK` flags body weight rising while absolute strength does not, `MAINTAIN` or no phase looks at absolute | none |
| REQ-ENG-2 | Failed jump: after an `INCREASE`, if half or more of the sets fall under the range minimum in two sessions in a row, suggest the previous ladder step | `ROLLBACK` |
| REQ-ENG-3 | Big jumps: before an `INCREASE`, estimate reps at the next step from the 1RM; if below the minimum, suggest working 1 or 2 reps past the ceiling, or raise only the top set | `EXTEND_RANGE` |
| REQ-ENG-4 | Worsening is not stalling: performance dropping two sessions in a row at the same weight is acted on sooner than a stall | `WORSENING` |
| REQ-ENG-5 | Staged stall handling: hold; then suggest a reset of one ladder step (`STALL_RESET_PERCENT`, 10 %); after two stalls past a reset, suggest another rep range or a variation | `STALL_RESET_SUGGESTED` |
| REQ-ENG-6 | General fatigue: if `FATIGUE_STALLED_SHARE` (0.35) or more of the week's exercises are stalled or worsening, suggest a full deload week | `FATIGUE_DELOAD_SUGGESTED` |
| REQ-ENG-7 | In-session drop: compare today's rep drop between first and last set with the median drop of the last sessions; if it exceeds that by `DROP_EXCESS_POINTS` (15), say "keep the weight today" | none |
| REQ-ENG-8 | Stall by time: best estimated 1RM of the last `STALL_WINDOW_DAYS` (21) without improving, with at least `STALL_MIN_SESSIONS` (3) sessions in the window | none |
| REQ-ENG-9 | Optional one-tap pre-workout check "Bien / Normal / Cansado" (not RIR or RPE, ignorable, local, off by default); "Cansado" means no increase is suggested that day. **Owner decision pending** | none |

Worked example for ENG-1: body weight 100 → 70 kg, bench 70 → 60 kg: absolute −14 %, simple relative +22 %, adjusted +9 %.

Evidence and its limits:
- The exponent 0.67 comes from geometric similarity ([Vanderburgh](https://hrcak.srce.hr/file/43521)). World records give about 0.64 to 0.65 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/18172672/)); other samples give lower or higher values by lift and population ([SCU](https://researchportal.scu.edu.au/esploro/outputs/journalArticle/A-comparison-of-ratio-and-allometric/991012821098802368), [NSCA](https://www.nsca.com/education/articles/kinetic-select/normalizing-fitness-data/), [Penn State](https://pure.psu.edu/en/publications/methodological-report-the-appropriate-scaling-of-weightlifting-pe/)). It is only compared within one exercise over time.
- Reset size (ENG-5) is a coaching convention: a practitioner source resets 5 % under 40 and 10 % over 40 after a long layoff ([Starting Strength](https://mail.startingstrength.com/article/the-reset-why-and-how)) and warns that repeated resets failing at the same place need a different change ([Lifetime Novice](https://deepsquatsshallowthoughts.substack.com/p/rethinking-the-re-set)).
- Deload consensus defines the concept and design principles without fixed numbers; a practical guide says every 4 to 8 weeks is common ([Bell 2023, Delphi](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/); [practical guide](https://shura.shu.ac.uk/35313/)).
- In-session drop (ENG-7): studies measure velocity loss, not reps. 20 % and 40 % thresholds gave similar strength gains, with less fatigue at 20 % and a tendency to favor hypertrophy at 40 % ([2023 RCT](https://pubmed.ncbi.nlm.nih.gov/36754062/), [PMC9012837](https://pmc.ncbi.nlm.nih.gov/articles/PMC9012837), [Springer 2022](https://link.springer.com/content/pdf/10.1007/s00421-022-04925-3.pdf)). Using rep drop as a proxy is a convention.

Tests first: one case per rule and per band; properties: a rollback never goes below the lowest step; no suggestion lowers weight except `RETURN_AFTER_BREAK`, `ROLLBACK` or a confirmed reset; `suggestNextTarget` stays under 2 ms.

## Parameters by age band (REQ-AGE)

Status: after v1.0.
- REQ-AGE-1: optional `birth_year` (year only) in `identity_users`; if absent, behavior is the current one.
- REQ-AGE-2: derive `AgeBand` (`UNDER_40`, `FROM_40`, `FROM_60`). Move into a table by band: `RETURN_LOAD_FACTOR`, stall sessions, deload interval, and the ENG parameters (`STALL_RESET_PERCENT`, `STALL_WINDOW_DAYS`, `STALL_MIN_SESSIONS`, `FATIGUE_STALLED_SHARE`, `DROP_EXCESS_POINTS`). Every value equals the base value until a later decision changes it.
- REQ-AGE-3: never compare a person with another person or with external tables. Loads already differ by person because they come from history.
- REQ-AGE-4: height is not collected and BMI is not computed: no rule uses height, and without body fat BMI misreads muscular people. A scale cannot tell fat from muscle, so phase alerts also require a strength signal (`FAST_LOSS_WITH_STRENGTH_DROP`). Revisit only if a rule needs height.

Evidence: older adults show a smaller muscle growth response ([2020 meta-analysis](https://pubmed.ncbi.nlm.nih.gov/32948100/)); higher volume gives larger strength gains ([2024 review](https://pubmed.ncbi.nlm.nih.gov/38128241/)); recovery after a single session is poorly mapped ([2023 scoping review](https://link.springer.com/10.1186/s40798-023-00597-1), [recovery review](https://pubmed.ncbi.nlm.nih.gov/38689583/)). No source gives numbers per age.

## No sex-dependent calculations (REQ-SEX)

Status: proposed constraint.
- REQ-SEX-1: no sex or gender field is collected and no rule depends on it. The engine compares a person only with their own history.
- REQ-SEX-2: estimated 1RM, the allometric exponent and relative strength are the same for everyone.
- REQ-SEX-3: no menstrual-cycle tracking or adjustment.
- REQ-SEX-4: the relative size of a fixed jump depends on the load (+2.5 kg is 2.5 % on 100 kg and 6 % on 40 kg). It is handled by load: the user's own weight steps, the user-set `increment` (for example 1.25 kg), and ENG-3. Never by sex.
- If a future rule needs sex, it needs an owner decision, an optional field and a data-protection review.

Evidence: young and middle-aged adults gain similar muscle size and lower-body strength across sexes, with a larger relative upper-body strength gain in women ([Roberts 2020](https://pubmed.ncbi.nlm.nih.gov/32218059/)); in older adults men gain more absolute strength and women more relative lower-body strength, with conclusions depending on absolute or relative measures ([Jones 2021](https://doi.org/10.1007/s40279-020-01388-4), [2023 update](https://pubmed.ncbi.nlm.nih.gov/37507092/)); stronger people fatigue more regardless of sex ([PMC12421175](https://pmc.ncbi.nlm.nih.gov/articles/PMC12421175)); the menstrual cycle shows no influence in an umbrella review ([PMC10076834](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10076834/)) and a medium effect on isometric maximal strength in the late follicular phase in a 2024 meta-analysis ([PMC10818650](https://pmc.ncbi.nlm.nih.gov/articles/PMC10818650)), with inconsistent phase verification. No source gives progression numbers per sex.

## Training experience and routine age (REQ-EXP)

Status: after v1.0. Story: US-03.
- REQ-EXP-1: the user may type, as month and year only, when they started lifting regularly (`identity_users.training_since`) and when they started following each routine (`routines.started_on`), including time before the app. Both optional.
- REQ-EXP-2: the engine uses the larger of the typed value and the logged history, so a missing value never makes things worse.
- REQ-EXP-3: derive `ExperienceBand` (`NOVICE`, `INTERMEDIATE`, `ADVANCED`; starting cuts: under 6 months, under 24 months, 24 or more) and `routineWeeks`. Never shown as a label or compared with anyone. Band parameters live in the same table as REQ-AGE and start equal to the base.
- REQ-EXP-4: while `routineWeeks` is under `ADAPTATION_WEEKS` (3), the first sessions of an exercise do not count toward a stall.
- REQ-EXP-5: past `ROUTINE_REVIEW_WEEKS` (12) with a stall at an exercise, ENG-5 may go straight to suggesting a variation. Always a suggestion.
- REQ-EXP-6: both fields are personal data: included in export and deletion through `PersonalDataPort`; contract and migration change first. How `training_since` travels (profile endpoint or sync entity) is decided at implementation.

Evidence: the ACSM position stand separates novice, intermediate and advanced lifters by experience ([2009](https://pubmed.ncbi.nlm.nih.gov/19204579/)); classification is inconsistent and misclassification is a known risk ([classification model](https://www.researchgate.net/profile/Evaldo-Junior-3/publication/349287497_Classification_and_Determination_Model_of_Resistance_Training_Status/links/6029329b299bf1cc26c4894e/Classification-and-Determination-Model-of-Resistance-Training-Status.pdf)); an update notes minimal experience effects in earlier work and mostly inexperienced samples ([PMC12965823](https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823)). No source gives thresholds in months. Rejected: asking for a level label (invites comparison) and strength benchmarks against external tables.

## Daily reminder (REQ-PUSH)

Status: v1.0. Story: US-11. Architecture decision: [ADR-015](../adr/ADR-015-web-push-without-library.md).
- REQ-PUSH-1: the job runs every hour and wakes only people whose chosen local hour matches and who have a plan for today.
- REQ-PUSH-2: the push carries no payload. The service worker builds the Spanish text ("Hoy toca …" or "Hoy descansas") from local data and the i18n catalog, and shows a generic text if local data is missing.
- REQ-PUSH-3: a subscription is only accepted for an allow-listed push-service host over HTTPS (protection against SSRF). A `404` or `410` on send deletes it.
- REQ-PUSH-4: without VAPID keys configured the API only logs; it never fails to start.

## Data policy consent (REQ-CONSENT)

Status: v1.0. Story: US-12 (Ley 1581 de 2012).
- REQ-CONSENT-1: the person accepts the current data policy once, from the app, right after the first sign-in. `GET /v1/me` says whether they accepted and which version is required (`consent.requiredVersion`).
- REQ-CONSENT-2: `PUT /v1/me/consent` with `{"version": "<required version>"}` stores the version and the time. It is idempotent: repeating it leaves the same result. A version other than the required one is `422 VALIDATION_FAILED`.
- REQ-CONSENT-3: until the person accepts the required version, every `/v1/**` route except health, `GET /v1/me` and `/v1/me/**` answers `403 CONSENT_REQUIRED`. Export and account deletion never depend on consent.
- REQ-CONSENT-4: publishing a new policy means changing the required version (`MATIAS_CONSENT_VERSION`); everyone is asked again. An empty value turns the check off (tests only).
- REQ-CONSENT-5: the acceptance is cached in memory per instance, like the user id, so the check costs no database query after the first request.

## Coach (REQ-COACH)

Status: after v1.0. Story: US-30. Architecture decision: [ADR-012](../adr/ADR-012-coach-relationship.md).
- REQ-COACH-1: linking uses a code. The athlete taps "Generate code": 8 Crockford base32 characters, valid 24 hours, single use; a new code replaces the old one.
- REQ-COACH-2: the coach types the code, which creates a `PENDING` request and consumes the code. The athlete is told by Web Push and also sees it in the profile. Accepting makes the link `ACTIVE`.
- REQ-COACH-3: accepting is the explicit, dated and versioned authorization (Ley 1581, health data). Either side can revoke at any time. Review with a lawyer before opening to more users.
- REQ-COACH-4: failed redeems are limited to 5 per hour per user; the sixth is `TEMPORARILY_BLOCKED`. Four-digit codes were rejected: 10^4 values are guessable in minutes.
- REQ-COACH-5: with an `ACTIVE` link the coach can read routine, sessions, sets, weights, body weight and progress of that athlete, and edit `routine`, `routineDay` and `routineExercise`. The coach cannot log sets, sessions or body weight, see other athletes, or export or delete the athlete's account.
- REQ-COACH-6: every coach edit is audited (who, when, what) and visible to the athlete. Edits use the normal `clientUpdatedAt` conflict rule.
- REQ-COACH-7: cost: everything on demand, 3 requests per link, no polling, expired codes removed by the daily cleanup.
- REQ-COACH-8: routes in one `CoachingController`: `POST /v1/coaching/invite-code`, `POST /v1/coaching/links`, `GET /v1/coaching/links`, `POST /v1/coaching/links/{id}/accept`, `DELETE /v1/coaching/links/{id}`, `GET /v1/coaching/athletes/{athleteId}/sync/pull`, `POST /v1/coaching/athletes/{athleteId}/sync/push` (routine entities only). New error codes (for example `COACH_LINK_NOT_ACTIVE`) with Spanish messages; the permission matrix gains active, pending and revoked rows.
