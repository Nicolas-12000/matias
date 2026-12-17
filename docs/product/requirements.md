# Requirements

Rules and limits the system respects. Stories: [user-stories.md](user-stories.md).

## Engine progression rules (REQ-ENG)

Principles: everything comes from the person's own history; the engine never lowers a weight unless the user accepts it (resets are a one-tap suggestion); no RIR or RPE; the app never claims muscle gain or fat loss. The numbers below are conventions of the app, not research results, unless a source is cited. Stories: US-03, US-05, US-06.

| ID | Requirement | New codes |
| --- | --- | --- |
| REQ-ENG-1 | Show three strength numbers: absolute (estimated 1RM), simple relative (1RM ÷ body weight) and adjusted relative (1RM ÷ body weight^`ALLOMETRIC_EXPONENT`, 0.67). Verdict by phase: `CUT` looks at the adjusted one, `BULK` flags body weight rising while absolute strength does not, `MAINTAIN` or no phase looks at absolute | none |
| REQ-ENG-2 | Failed jump: after an `INCREASE`, if half or more of the sets fall under the range minimum in two sessions in a row, suggest the previous ladder step | `ROLLBACK` |
| REQ-ENG-3 | Big jumps: before an `INCREASE`, estimate reps at the next step from the 1RM; if below the minimum, suggest working 1 or 2 reps past the ceiling, or raise only the top set | `EXTEND_RANGE` |
| REQ-ENG-4 | Worsening is not stalling: performance dropping two sessions in a row at the same weight is acted on sooner than a stall | `WORSENING` |
| REQ-ENG-5 | Staged stall handling: hold; then suggest a reset of one ladder step (`STALL_RESET_PERCENT`, 10 %); after two stalls past a reset, suggest another rep range or a variation | `STALL_RESET_SUGGESTED` |
| REQ-ENG-8 | Stall by time: best estimated 1RM of the last `STALL_WINDOW_DAYS` (21) without improving, with at least `STALL_MIN_SESSIONS` (3) sessions in the window | none |
| REQ-ENG-9 | Optional one-tap pre-workout check "Bien / Normal / Cansado" (not RIR or RPE, ignorable, local, off by default); "Cansado" means no increase is suggested that day | none |

Worked example for ENG-1: body weight 100 → 70 kg, bench 70 → 60 kg: absolute −14 %, simple relative +22 %, adjusted +9 %.

Evidence and its limits:
- The exponent 0.67 comes from geometric similarity ([Vanderburgh](https://hrcak.srce.hr/file/43521)). World records give about 0.64 to 0.65 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/18172672/)); other samples give lower or higher values by lift and population ([SCU](https://researchportal.scu.edu.au/esploro/outputs/journalArticle/A-comparison-of-ratio-and-allometric/991012821098802368), [NSCA](https://www.nsca.com/education/articles/kinetic-select/normalizing-fitness-data/), [Penn State](https://pure.psu.edu/en/publications/methodological-report-the-appropriate-scaling-of-weightlifting-pe/)). It is only compared within one exercise over time.
- Reset size (ENG-5) is a coaching convention: a practitioner source resets 5 % under 40 and 10 % over 40 after a long layoff ([Starting Strength](https://mail.startingstrength.com/article/the-reset-why-and-how)) and warns that repeated resets failing at the same place need a different change ([Lifetime Novice](https://deepsquatsshallowthoughts.substack.com/p/rethinking-the-re-set)).

Tests first: one case per rule; properties: a rollback never goes below the lowest step; no suggestion lowers weight except `RETURN_AFTER_BREAK`, `ROLLBACK` or a confirmed reset; `suggestNextTarget` stays under 2 ms.

## Daily reminder (REQ-PUSH)

Story: US-11. Architecture decision: [ADR-008](../adr/ADR-008-web-push-without-library.md).
- REQ-PUSH-1: the job runs every hour and wakes only people whose chosen local hour matches and who have a plan for today.
- REQ-PUSH-2: the push carries no payload. The service worker builds the Spanish text ("Hoy toca …" or "Hoy descansas") from local data and the i18n catalog, and shows a generic text if local data is missing.
- REQ-PUSH-3: a subscription is only accepted for an allow-listed push-service host over HTTPS (protection against SSRF). A `404` or `410` on send deletes it.
- REQ-PUSH-4: without VAPID keys configured the API only logs; it never fails to start.

## Data policy consent (REQ-CONSENT)

Story: US-12 (Ley 1581 de 2012).
- REQ-CONSENT-1: the person accepts the current data policy once, from the app, right after the first sign-in. `GET /v1/me` says whether they accepted and which version is required (`consent.requiredVersion`).
- REQ-CONSENT-2: `PUT /v1/me/consent` with `{"version": "<required version>"}` stores the version and the time. It is idempotent: repeating it leaves the same result. A version other than the required one is `422 VALIDATION_FAILED`.
- REQ-CONSENT-3: until the person accepts the required version, every `/v1/**` route except health, `GET /v1/me` and `/v1/me/**` answers `403 CONSENT_REQUIRED`. Export and account deletion never depend on consent.
- REQ-CONSENT-4: publishing a new policy means changing the required version (`MATIAS_CONSENT_VERSION`); everyone is asked again. An empty value turns the check off (tests only).
- REQ-CONSENT-5: the acceptance is cached in memory per instance, like the user id, so the check costs no database query after the first request.
