# Product

What M.A.T.I.A.S. is for, who uses it and where each rule lives.

## The problem

Progressing in the gym means remembering what you lifted, deciding what to lift next and noticing when something stops working. People do it in their heads, in a notebook or in an app that needs signal and too many taps. M.A.T.I.A.S. does those three things on the phone, with or without signal.

## Who uses it

| Who | What they need |
| --- | --- |
| Visitor | Try the whole training log in the browser, without an account |
| Lifter | Log, progress and keep the data on every device |
| Coach | See and adjust the routine of whoever authorised them |
| Admin | Invite people and look after the catalog, without seeing anyone's training |

## Scope

- **In:** weekly routines, set logging, load suggestions, warm-ups, alerts, body weight and phase, progress, coaches, community routines, and sharing as an image or PDF.
- **Out, on purpose:** calories and meals, body fat, progress photos, RIR and RPE, sign-in with social networks, AI features and open sign-up.

## Which document answers what

| Document | Question it answers |
| --- | --- |
| [User stories](user-stories.md) | Who needs what, and how do we know it works? |
| [Requirements](requirements.md) | What must the system do or respect (rules, limits, evidence, quality)? |
| [ADRs](../adr/README.md) | Why is the system built this way, and what did we reject? |

A change goes in exactly one of them. If it is a rule of the training engine, a screen or a field, it is a requirement. If it is hard to reverse, has real alternatives and affects how the system is built, it is an ADR.

## From a need to the code

The code and the tests cite the IDs, so searching for one, such as `REQ-SESSION-3`, leads to where it is built.

| Need | Stories | Requirements | Decisions |
| --- | --- | --- | --- |
| Log a workout | US-01, US-02, US-07, US-15, US-28 | REQ-SESSION, REQ-REST | [001](../adr/ADR-001-offline-first.md) |
| Know what to lift | US-03, US-04, US-05, US-08 | REQ-ENG, REQ-AGE, REQ-WARM | [001](../adr/ADR-001-offline-first.md) |
| Train in any gym | US-14 | REQ-GYM | [001](../adr/ADR-001-offline-first.md), [004](../adr/ADR-004-aurora-dsql-postgres-sql.md) |
| Plan the week | US-10, US-24, US-25 | REQ-ROUTINE, REQ-EXERCISE | [001](../adr/ADR-001-offline-first.md) |
| See progress | US-06, US-17, US-23 | REQ-PROGRESS, REQ-RECORD, REQ-WEIGH | [007](../adr/ADR-007-frontend-static-pwa.md) |
| Share it | US-18, US-19 | REQ-SHARE | [007](../adr/ADR-007-frontend-static-pwa.md) |
| Be reminded | US-11, US-27 | REQ-PUSH, REQ-NOTICE | [008](../adr/ADR-008-web-push-without-library.md), [009](../adr/ADR-009-service-worker-after-export.md) |
| Have an account | US-12, US-13, US-16, US-22, US-26 | REQ-ACCOUNT, REQ-SIGNIN, REQ-CONSENT, REQ-SETTINGS, REQ-DATA | [006](../adr/ADR-006-security-model.md), [013](../adr/ADR-013-web-sign-in-and-session.md), [014](../adr/ADR-014-aws-sdk-for-cognito-accounts.md) |
| Coach someone | US-30, US-31 | REQ-COACH | [012](../adr/ADR-012-coach-relationship.md) |
| Look after the catalog and the community | US-20, US-21 | REQ-EXERCISE-8, REQ-ROUTINE-9, REQ-ACCOUNT-13 | [006](../adr/ADR-006-security-model.md) |
| Try it, or find who built it | US-09, US-42 | REQ-SITE, REQ-SIGNIN-4 | [007](../adr/ADR-007-frontend-static-pwa.md), [010](../adr/ADR-010-host-headers-and-strict-csp.md) |
| Keep it free and easy to run | US-40, US-41 | REQ-QUALITY, REQ-ERROR | [002](../adr/ADR-002-zero-cost-aws.md), [003](../adr/ADR-003-java-spring-lambda.md), [015](../adr/ADR-015-aws-runtime.md) |

## Words used everywhere

| Word | Meaning |
| --- | --- |
| Rep range | The least and the most repetitions asked of a set, for example 8 to 12 |
| Double progression | First more repetitions inside the range, then more weight |
| Working weight | The weight of the first working set of the day |
| Top set and back-off sets | One heaviest set, followed by lighter ones |
| Warm-up set | A lighter set before the working ones. It never counts for progress |
| 1RM | The most weight someone could lift once. The app estimates it and never asks for it |
| Relative strength | Estimated 1RM compared with body weight |
| Stall | Several sessions without improving on the first of them |
| Deload week | A planned week with half the sets, to recover |
| Progression context | Same exercise, set scheme and rep range (and gym, in machines). Only sessions of the same context are compared |
| Weight ladder | The weights that can really be loaded or picked for an exercise |
| Outbox | Changes saved on the device that are waiting to be sent |
| Huella | "Paw print": an image for a story drawn from the person's own training |
