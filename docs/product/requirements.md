# Requirements

What the system does and the limits it respects. Each rule has a stable ID that the code and the tests cite. The needs behind them are in the [user stories](user-stories.md), and the [product page](README.md#from-a-need-to-the-code) joins the two.

## Contents

- [Engine progression rules (REQ-ENG)](#engine-progression-rules-req-eng)
- [Equipment profile and gyms (REQ-GYM)](#equipment-profile-and-gyms-req-gym)
- [Workout session states (REQ-SESSION)](#workout-session-states-req-session)
- [Routines and community (REQ-ROUTINE)](#routines-and-community-req-routine)
- [Accounts and closed sign-up (REQ-ACCOUNT)](#accounts-and-closed-sign-up-req-account)
- [Sign-in on the web (REQ-SIGNIN)](#sign-in-on-the-web-req-signin)
- [Exercises of one's own (REQ-EXERCISE)](#exercises-of-ones-own-req-exercise)
- [Progress, from general to specific (REQ-PROGRESS)](#progress-from-general-to-specific-req-progress)
- [Body weight in exercises, and the weekly weigh-in (REQ-WEIGH)](#body-weight-in-exercises-and-the-weekly-weigh-in-req-weigh)
- [In-app notices and pending sets (REQ-NOTICE)](#in-app-notices-and-pending-sets-req-notice)
- [Warm-up sets (REQ-WARM)](#warm-up-sets-req-warm)
- [Rest between sets (REQ-REST)](#rest-between-sets-req-rest)
- [Personal records (REQ-RECORD)](#personal-records-req-record)
- [Settings of the person (REQ-SETTINGS)](#settings-of-the-person-req-settings)
- [Data check (REQ-DATA)](#data-check-req-data)
- [Daily reminder (REQ-PUSH)](#daily-reminder-req-push)
- [Data policy consent (REQ-CONSENT)](#data-policy-consent-req-consent)
- [Coach (REQ-COACH)](#coach-req-coach)
- [Sharing: Huellas and PDF (REQ-SHARE)](#sharing-huellas-and-pdf-req-share)
- [Public site: search, assistants and reserved mode (REQ-SITE)](#public-site-search-assistants-and-reserved-mode-req-site)
- [When a screen fails (REQ-ERROR)](#when-a-screen-fails-req-error)
- [Quality (REQ-QUALITY)](#quality-req-quality)

## Engine progression rules (REQ-ENG)

Principles: everything comes from the person's own history; the engine never lowers a weight unless the user accepts it (resets, failed jumps and the general deload are one-tap suggestions; the only automatic drops are returning after a break, first-session calibration and a deload the user activated); no RIR or RPE; the app never claims muscle gain or fat loss. The numbers below are conventions of the app, not research results, unless a source is cited. Stories: US-03, US-05, US-06.

| ID | Requirement | New codes |
| --- | --- | --- |
| REQ-ENG-1 | Show three strength numbers: absolute (estimated 1RM), simple relative (1RM ÷ body weight) and adjusted relative (1RM ÷ body weight^`ALLOMETRIC_EXPONENT`, 0.67). Verdict by phase: `CUT` looks at the adjusted one, `BULK` flags body weight rising while absolute strength does not, `MAINTAIN` or no phase looks at absolute | none |
| REQ-ENG-2 | Failed jump: a set that moved to a higher weight falls under the range minimum in two sessions in a row; suggest (confirmable) going back to the previous weight with the range maximum as target, once per step suggest a smaller jump, and retry with a staged increase after two sessions back at the maximum. A second failure at the same step suggests another range or a variation | `FAILED_JUMP` |
| REQ-ENG-3 | Viable jumps: before an increase, estimate reps at the next available weight from the 1RM. At or above the minimum: normal increase. Below it: staged increase, one more set moves each session; `TOP_SET_BACKOFF` raises only the top set | `STAGED_INCREASE` |
| REQ-ENG-4 | Worsening is not stalling: performance dropping two sessions in a row at the same weight is acted on sooner than a stall | `WORSENING` |
| REQ-ENG-5 | Staged stall handling: hold; then a confirmable reset of one step (about 5–10 %, `STALL_RESET_PERCENT`); after two resets in the same context, suggest another rep range or a variation | `RESET_SUGGESTED`, `CHANGE_RANGE_OR_VARIANT` |
| REQ-ENG-6 | General fatigue: `FATIGUE_STALLED_SHARE` (0.35) or more of the week's contexts stalled or worsening, with at least three contexts, suggests a full deload week. Hoy offers it with "Ver mi semana" and "Ahora no" (quiet for 7 days); never with a workout open, together with the weigh-in notice, or within 21 days of another deload | `DELOAD_SUGGESTED` |
| REQ-ENG-7 | Drop inside the session: reps falling more than `DROP_EXCESS_POINTS` (15) over the person's own average of the last 6 sessions, or a session 1RM more than 5 % under the median of the last 5, suggests holding the weight today | `HOLD_TODAY` |
| REQ-ENG-8 | Stall by time: at least `STALL_MIN_SESSIONS` (3) sessions of the context in the last `STALL_WINDOW_DAYS` (21), counted from the latest, and none improves on the first of them. Improving is more weight, a better estimated 1RM, more total reps with the same weights, or more sets at the new weight. A break of 14 days or a lower weight starts the comparison again, also for the fatigue signals, and going down because of a break is not a reset tried | none |
| REQ-ENG-9 | Optional one-tap pre-workout check "Bien / Normal / Cansado" (not RIR or RPE, ignorable, local, off by default); "Cansado" means no increase is suggested that day. The check is kept on the session and never removes data: statistics and records always count it. In stall and worsening detection a tired session that did not beat the previous one is not evidence against the person; one that did improve counts in full | none |
| REQ-ENG-10 | Deload week worked out for the person: between the two dates every exercise keeps its weight, does half the sets and half the warm-ups (rounded up, REQ-WARM-8) and aims at the range minimum. Programming it shows the whole week first, day by day, with sets, reps and weights. While it runs, "Mi rutina" shows every day with the values of that week and the normal ones beside them; they are worked out, not written over the routine, so the day after it is exactly as it was. An exercise never done before has nothing to unload and keeps its normal sets | none |

### Parameters by age (REQ-AGE)

The owner asked for age to count (2026-12-23). Date of birth is optional; without it the base values apply. Age never sets a load and never compares people: loads come from the person's own history. It only changes how much time the engine gives.

| Band | Weight when returning from a break | Stall window | Sessions to call a stall | Weight increase |
| --- | --- | --- | --- | --- |
| under 18 | 90 % | 21 days | 3 | always one set per session |
| 18 to 39, or unknown | 90 % | 21 days | 3 | all sets, staged only on a big jump |
| 40 to 59 | 85 % | 28 days | 4 | same |
| 60 to 69 | 80 % | 42 days | 5 | same |
| 70 or more | 75 % | 56 days | 6 | always one set per session |

The numbers are conventions of the app, to be adjusted with usage data: no study read publishes them. Without an account the date stays in the browser. What the studies give is the direction:
- Competitive powerlifters gain most in the first year (7.5 to 12.5 %) and much less later. Women over 59 still improved 2.5 to 5 %; men over 69 lost about 0.35 % a year ([Latella 2024](https://doi.org/10.1007/s40279-023-01962-6)). So from 70 on, holding the weight is given much more time before it is called a stall.
- People of 75 and over, and of 80 and over, still gain strength with training ([Grgic 2020](https://doi.org/10.1007/s40279-020-01331-7)). So the app never stops suggesting increases because of age: it makes them smaller.
- Older adults lose muscle size when they stop, more so after 31 weeks or longer ([Grgic 2022](https://doi.org/10.3390/ijerph192114048)).

Gender changes no strength rule. With the same program men and women gain muscle and lower-body strength alike in relative terms, and women gain relatively more in the upper body ([Roberts 2020](https://doi.org/10.1519/JSC.0000000000003521)). Different absolute loads already come from each person's history, and a jump that is large for a light load is staged for anyone (REQ-ENG-3). Gender is only used for the weekly body-weight pace (REQ-WEIGH-10).

Worked example for ENG-1: body weight 100 → 70 kg, bench 70 → 60 kg: absolute −14 %, simple relative +22 %, adjusted +9 %.

Evidence and its limits:
- The exponent 0.67 comes from geometric similarity ([Vanderburgh](https://hrcak.srce.hr/file/43521)). World records give about 0.64 to 0.65 ([PubMed](https://pubmed.ncbi.nlm.nih.gov/18172672/)); other samples give lower or higher values by lift and population ([SCU](https://researchportal.scu.edu.au/esploro/outputs/journalArticle/A-comparison-of-ratio-and-allometric/991012821098802368), [NSCA](https://www.nsca.com/education/articles/kinetic-select/normalizing-fitness-data/), [Penn State](https://pure.psu.edu/en/publications/methodological-report-the-appropriate-scaling-of-weightlifting-pe/)). It is only compared within one exercise over time.
- Reset size (ENG-5) is a coaching convention: a practitioner source resets 5 % under 40 and 10 % over 40 after a long layoff ([Starting Strength](https://mail.startingstrength.com/article/the-reset-why-and-how)) and warns that repeated resets failing at the same place need a different change ([Lifetime Novice](https://deepsquatsshallowthoughts.substack.com/p/rethinking-the-re-set)).

Discarded alternatives:
- Strength tables by body weight, sex or age: beginners vary widely and machine numbers are not real kilograms.
- Raising every set at once for any jump: it asks for +20 % jumps that fail the rep range. Staging (ENG-3) keeps every goal inside the routine range; extending the range above the ceiling was rejected for the same reason.
- Staging the back-off sets before the top set: more rules for little gain; only the top set rises.
- Converting machine weights between units or gyms: the numbers are not kilograms.
- Recording RIR or RPE to detect fatigue: out of scope; fatigue comes from reps, weights and dates.
- A server job to auto-close sessions: it would add scheduled invocations for something the client decides when it opens.

Tests first: one case per rule; properties: a failed-jump or reset suggestion never goes below the lowest step; no suggestion lowers weight except `RETURN_AFTER_BREAK`, `CALIBRATING`, `FAILED_JUMP` or `RESET` (the last two confirmed by the user); every rep target stays inside the routine range; no suggested weight is outside the equipment profile; `suggestNextTarget` stays under 2 ms. The reset and fatigue thresholds are conventions of common training practice, not values from a study: they live in one thresholds file and are reviewed against sources before they change.

## Equipment profile and gyms (REQ-GYM)

Stories: US-03, US-14. Architecture decision: [ADR-001](../adr/ADR-001-offline-first.md) and [ADR-004](../adr/ADR-004-aurora-dsql-postgres-sql.md).
- REQ-GYM-1: each gym has a profile per equipment type, asked once ("Mi gimnasio" screen, skippable with typical values). Barbell: bar weight and plates (typical kg: 1.25, 2.5, 5, 10, 15, 20, 25; lb: 2.5, 5, 10, 25, 35, 45, 100). Dumbbells: the rack, per dumbbell. Machines and cables: nothing, learned from what is logged.
- REQ-GYM-2: custom values are allowed: plates 0.25–100, bar 0–50, dumbbells by list or fixed step, with friendly validation that never blocks the rest of the screen.
- REQ-GYM-3: logging convention: barbell total including the bar; dumbbell per dumbbell; machine as the machine shows it. Machines are never converted (`MACHINE_UNITS`).
- REQ-GYM-4: the profile gives the possible weights, the smallest jump and a plate calculator (plates per side, heaviest first).
- REQ-GYM-5: progression context is exercise, set scheme and rep range, plus gym for machines and cables. Suggestions, stalls and jumps use one context; statistics and records use the whole exercise history (machines per gym).
- REQ-GYM-6: in a new gym, barbells and dumbbells keep progressing (rounded to the new gym's weights, converted if the unit changes); a machine with the same unit gets a reference of 0.85 × the last working weight (`NEW_GYM_REFERENCE`); a machine in another unit or in machine units gets no number, only a grey hint (`FIRST_TIME`).
- REQ-GYM-7: first-session calibration: after each set the engine suggests the next weight that would give the middle of the range; in sessions 2 and 3 it may move more than one step when the range was clearly exceeded. It also applies to machines, pulleys and dumbbells without a rack, where the weights are worked out with REQ-GYM-15.
- REQ-GYM-8: warm-ups are optional, never below the empty bar, rounded to buildable weights, stored apart from working sets when ticked and never counted for progression, records or effective sets.
- REQ-GYM-9: kg is the standard unit. Each exercise can be switched to lb per gym; the choice is stored per (user, gym, exercise) and synced. A gym keeps one profile per equipment type and unit, so plates and racks exist in kg and lb at the same time (mixing both on one bar is out of scope). Each set stores `weight` and `unit` as logged and is never rewritten; a derived `weightKg` feeds statistics, records, 1RM, relative strength and effective sets. The engine works in the exercise's current unit. Switching an exercise that has history converts the last working weight and rounds it down to the nearest available weight in the new unit; progression continues (not `NEW_CONTEXT`). "Previous" and history show each set in its original unit; statistics use the user's preferred unit.
- REQ-GYM-10: the gym's bar is only the usual one. Each barbell exercise can use another (Olympic, 15 kg, EZ bar of about 10 kg, or a custom weight between 0 and 50), chosen from its card and remembered per (user, gym, exercise) in `exerciseSettings.barWeight`, in the exercise's unit; empty means the gym's bar. Suggestions, warm-ups and plates use that bar, and the logged weight is still the total. Changing the unit clears it.
- REQ-GYM-11: a gym lists the bars it has, chosen like the plates (typical or custom, at least one). One of them is the usual one. An exercise's card offers only the bars of the gym plus the one it already uses; until someone marks bars, it offers the typical ones. A bar typed in an exercise belongs to that exercise.
- REQ-GYM-12: the gym screen shows the current gym and one button to change it, however many there are; the list opens in a sheet, with a search box from 8 gyms on. A gym can be renamed and, unless it is the default one or has the open session, removed: its sessions and sets stay. Two gyms cannot share a name.
- REQ-GYM-13: on pulleys and machines the person writes the number the stack shows, and only one side's when there are two. A machine loaded with plates (T-bar row, Smith) shows no number: the person writes the sum of all its plates, without the machine. A double pulley makes the same number feel lighter, but always by the same amount on the same machine, so progress there is still true; that is why the ratio is never asked and these exercises are compared only inside one gym (REQ-GYM-5). The first time, the card says it in one line. Two different pulleys of one gym for the same movement are two exercises: the person creates their own.
- REQ-GYM-14: plates are drawn in even steps, height and width alike, from the 25 down: harmony first, not the exact size of a brand. None is larger than the 25, whatever it weighs: its number says the weight. Pounds are drawn by what they weigh in kg. Plates sit together, as on the bar.
- REQ-GYM-15: every weight that goes down (return after a break, reset, backoff sets, warm-ups) and every weight worked out from the estimated 1RM is rounded down the same way: to a weight the plates, the rack or the added loads allow, never below the lightest one there is. On machines and pulleys, and with dumbbells without a rack, the app only knows the weights the person has worked with, so a gap between them is filled with the jump set for that exercise or, without one, with the smallest jump seen, between 2.5 and 5.
- REQ-GYM-16: when an exercise also moves the body, the estimated reps with another weight count the body too: going from 10 to 12.5 kg added is 3 % more for a person of 75 kg, not 25 %.

## Workout session states (REQ-SESSION)

Story: US-15. Architecture decision: [ADR-001](../adr/ADR-001-offline-first.md) and [ADR-004](../adr/ADR-004-aurora-dsql-postgres-sql.md).
- REQ-SESSION-1: states `IN_PROGRESS`, `COMPLETED`, `INCOMPLETE`, `AUTO_CLOSED`, `DISCARDED`. One `IN_PROGRESS` session per user across devices; starting another routine with one open offers Continue, Finish or Discard (only without sets).
- REQ-SESSION-2: finishing with parts unlogged is always allowed, after a warning, and leaves `INCOMPLETE`. An optional reason ("Sin tiempo", "Cansancio", "Otro") is kept; "Cansancio" feeds fatigue signals. No question about pain or injuries.
- REQ-SESSION-3: after 2 hours without new sets an open session becomes `AUTO_CLOSED` (ended at its last set); with no sets, `DISCARDED`. The client applies it.
- REQ-SESSION-4: `AUTO_CLOSED` and `INCOMPLETE` sessions can be reopened for 72 hours from the last set while no other session started; the session keeps its original date.
- REQ-SESSION-5: if two devices sync an open session each, the server closes the older one at its last set; no set is lost.
- REQ-SESSION-6: `INCOMPLETE` and `AUTO_CLOSED` count for progression only in exercises with all their sets, for records with the sets logged, and always for weekly consistency. `DISCARDED` counts for nothing.
- REQ-SESSION-7: "Hoy" opens on the day of the calendar, or on the open workout if there is one, and moves on by itself when the date changes with the app open. Another day can be chosen; the choice holds while moving between screens and is forgotten when the app is opened again.
- REQ-SESSION-8: a finished workout can be moved to the day it was really done, today or earlier, from its summary or from the list of workouts. Its sets move with it and keep their hour, so the streak, the calendar, the breaks, the progression and the records are worked out with that day. Logging on Wednesday what was done on Monday never costs a day or a week.

## Routines and community (REQ-ROUTINE)

- REQ-ROUTINE-1: a person can keep several routines, with or without an account. Without one they live in the browser: publishing, the community and coaches need an account.
- REQ-ROUTINE-2: exactly one routine is in use. Activating another, on any device, turns the rest off; the one activated last wins.
- REQ-ROUTINE-3: the routine in use cannot change while a workout is open.
- REQ-ROUTINE-4: only a routine that is not in use can be deleted, after asking twice. Past workouts stay in the history, and the deleted routine no longer keeps its exercises from being removed.
- REQ-ROUTINE-5: each routine is private (default) or public. A public one shows its name, days, exercises, plan and notes, never weights, history or body weight.
- REQ-ROUTINE-6: a routine can be duplicated; the duplicate is private and not in use.
- REQ-ROUTINE-7: `/app/routines/community` (signed-in only; otherwise not found) lists public routines, shows one and copies it. Before opening one, its card says enough to choose: which days it trains and their names, how many exercises and sets, and the muscles with the most sets. Retrying the copy never makes two. The copy is private and editable, and is put in use only when none was.
- REQ-ROUTINE-8: the community shows the display name of who shared each routine (nothing if they have none), marks the person's own ones, and searches by routine name. Making a routine public says that the name will be seen.
- REQ-ROUTINE-9: an admin can take a public routine out of the community, after confirming. It becomes private; its owner keeps it and copies already made stay.
- REQ-ROUTINE-10: each routine can say since when it is followed: month and year only, optional, also from before using the app. It is set and removed in "Mis rutinas", travels with the routine to the account, is in the export and is erased with it. It is not part of a duplicate, a copy or what the community shows.
- REQ-ROUTINE-11: the age of a routine is counted from the earlier of that month and its first logged workout, so leaving it empty never makes things worse. A month counts from its last day, the only one that is certain (the current month, from today).
- REQ-ROUTINE-12: in the first 3 weeks (`ADAPTATION_WEEKS`) no session counts toward a stall, and later the stall is measured only with what came after them. Increases, failed jumps and worsening work as always.
- REQ-ROUTINE-13: from 12 weeks (`ROUTINE_REVIEW_WEEKS`), an exercise that is still stalled after holding the weight gets the suggestion of another range or variation without going through the resets (REQ-ENG-5). It is a suggestion and nothing changes by itself. A routine that still works is never questioned for its age: a [review of exercise variation](https://doi.org/10.1519/JSC.0000000000004258) found that some systematic variation helps and frequent random changes may hinder. The 3 and the 12 are conventions of the app: no source gives them in weeks.
- REQ-ROUTINE-14: signed in, the community is one tap away from the routine screen, also before having a routine.
- REQ-ROUTINE-15: the community starts with the two most common routines, so nobody faces it empty: push / pull / legs (6 days) and upper / lower (4 days). They come with the deployment, show no author and are copied like any other. They carry sets and ranges, with warm-ups and rests in automatic, never weights: the first session asks for them as always.
- REQ-ROUTINE-16: those two are also offered when creating a routine, with or without an account and without signal: one tap leaves the whole week in use, as a private copy to edit. Nobody gets one without choosing it.

## Accounts and closed sign-up (REQ-ACCOUNT)

Stories: US-12, US-13, US-16, US-22. Architecture decision: [ADR-006](../adr/ADR-006-security-model.md).
- REQ-ACCOUNT-1: nobody creates their own account. The app has "Iniciar sesión" and no sign-up route, screen or link. Accounts are created by an admin.
- REQ-ACCOUNT-2: an admin invites a person with email, display name and role from the admin users screen. The identity provider emails a temporary password with its default sender. Inviting is idempotent (`Idempotency-Key`).
- REQ-ACCOUNT-3: on first sign-in the person must replace the temporary password, then accept the data policy (REQ-CONSENT). Without consent the app cannot be used. An admin never gives consent for someone else.
- REQ-ACCOUNT-4: an admin can resend an invitation (only while the person has not signed in), disable, re-enable, change the role of and delete an account. An admin never sees or sets a final password, and cannot change their own role, disable or delete themselves, or remove the last admin.
- REQ-ACCOUNT-5: disabling closes the person's sessions and rejects any still-valid token (`USER_DISABLED`); data is kept and re-enabling restores access. Deleting an account deletes its data like `DELETE /v1/me`, after a two-step confirmation.
- REQ-ACCOUNT-6: every admin action on accounts is audited: who, what, to whom (account id, never the email), when and `errorId`. No health or training data.
- REQ-ACCOUNT-7: any person can change their display name, units, gym profile and reminders; change their password; recover it with an emailed code (also while sign-up is closed); change their email with verification sent to the new address (the old one keeps working until verified); and delete their account and data. Nobody can change their own role.
- REQ-ACCOUNT-8: account creation lives behind one port (`AccountProvisioning`) with a single implementation, and `MATIAS_SIGNUP_MODE=ADMIN_ONLY` is the only valid value; the user pool allows admin creation only. The web hides every sign-up element from that setting. Only the identity module's infrastructure may call the provider's administration APIs.
- REQ-ACCOUNT-9: the web screen for accounts is `/app/admin/users`. Anyone who is not an admin (signed out included) sees the same not-found page as for an address that does not exist, and there is no sign-up address. The server, not the screen, enforces the role on every `/v1/admin/**` call.
- REQ-ACCOUNT-10: the profile has "Tu cuenta" with the name, email and password, each changed in its own sheet. With an account, "Descargar mis datos" sends what is pending and then downloads the server's export. Deleting the account asks twice, deletes it on the server and then clears the device.
- REQ-ACCOUNT-11: an admin can invite someone straight from the top of their profile, with the same sheet as the accounts screen. Nobody else sees that button.
- REQ-ACCOUNT-12: date of birth is optional, set and removed by the person in Perfil, which shows the age worked out from it, from 1900 to today. The full date is kept (owner decision, 2026-12-23) so the age changes on the birthday. It is in the export and is erased with the account; neither admins nor coaches see it. It only feeds the parameters by age (REQ-AGE).
- REQ-ACCOUNT-13: "Administración" groups three admin screens: accounts, global catalog (create, edit, archive) and public routines (REQ-ROUTINE-9). Archiving asks twice: the exercise leaves the list for new routines and stays where it is already used. Anyone else sees "not found".
- REQ-ACCOUNT-14: the public site offers "Iniciar sesión" only to someone without an open session on that device. With one, only "Abrir la app" stays, also in place of "Probar sin cuenta", and the note about invitations goes away. An expired session brings them back.
- REQ-ACCOUNT-15: on the public site, "Iniciar sesión" in the header first opens a notice: only invited accounts can enter. It offers "Probar sin cuenta" first, as the main action, and "Iniciar sesión" below. A reserved site has no notice and goes straight to the sign-in screen.

## Sign-in on the web (REQ-SIGNIN)

Stories: US-12, US-13. Architecture decision: [ADR-013](../adr/ADR-013-web-sign-in-and-session.md).
- REQ-SIGNIN-1: the only account screen is `/app/sign-in`. No URL creates an account: the screen says that access is by invitation, the API has no sign-up endpoint and the identity provider only lets an admin create accounts. A build without an identity provider shows no sign-in at all.
- REQ-SIGNIN-2: a wrong email and a wrong password get the same message, and asking for a recovery code always gets the same answer, whether or not the account exists.
- REQ-SIGNIN-3: the API decides who may do what. The role kept on the device only decides which links are shown; editing it gives access to nothing.
- REQ-SIGNIN-4: using the app without an account sends nothing to the API or the identity provider, and does not load the sync code. Its only cost is the static files, once. When a workout starts, the browser is asked not to delete the data when it runs out of space, as at sign-in. Nothing waits for the answer.
- REQ-SIGNIN-5: with an account, a change is pushed in batches and changes are pulled when the app opens, when the connection returns, or when 15 minutes passed since the last pull; never on a timer. Without a valid session no request is sent.
- REQ-SIGNIN-6: an expired or rejected session keeps the local data and the pending changes, lets the person keep training and asks to sign in again.
- REQ-SIGNIN-7: if this browser has data from before signing in, the person chooses whether to move it to the account. Signing out warns about pending changes and deletes the account data from the device, except which notices were read (REQ-NOTICE-3) and the weigh-in reminder choice (REQ-WEIGH-4), which hold no training data.
- REQ-SIGNIN-8: signed out, "Iniciar sesión" is visible without searching: in the sidebar on a computer, at the top of Hoy on a phone (not during a workout), at the top of the profile, and in the site header from tablet width.
- REQ-SIGNIN-9: signing in on another device brings everything the account has: routines, sessions, sets, body weight, goals, phases and gyms. Later opens bring only what changed since the last one.
- REQ-SIGNIN-10: several edits of the same routine, day or planned exercise that were not sent yet travel as one operation with the last state. The routine is stored once, never as versions: an edit replaces the row. Only a coach's edits keep the row before and after (REQ-COACH-6).
- REQ-SIGNIN-11: signed out, the profile is open and works with the data of this browser: streak, weight, goal, phase, level, weekly pace, date of birth, deload, pause, check-in, gym, exercises, theme, downloading and erasing. None of it calls the API. A card says what an account adds (several devices, community, coach) with a link to sign in; it blocks nothing. On sign-in the device choices (level, pace, weigh-in reminder, check-in) move with the data unless the account already has its own.
- REQ-SIGNIN-12: the sign-in screen hides the app navigation, offers a way back to the app and lets the person see the password they typed.
- REQ-SIGNIN-13: syncing is automatic; as a plan B there is a button with the state ("3 cambios sin sincronizar") in the sidebar, in the top bar on tablets and, on phones, in "Tus datos" in Perfil as "Sincronizar datos" (Perfil is marked in the navigation while something could not be sent). A request with no answer in 15 seconds counts as not connected, and the button says so. One tap sends what is pending, brings what is new and opens a sheet with the result, "Sincronizar ahora" to repeat it, and the data check (REQ-DATA). It does not wait for the app's own retry pause, but always respects the server's `Retry-After`, and at most one attempt every 3 seconds goes out. If the session expired it leads to sign in. A long history (a new phone after more than a year) comes down in the background at a pace the server never takes for a machine: 8 requests at once and then one every 1.25 seconds, continuing where it was if the app is closed.

## Exercises of one's own (REQ-EXERCISE)

- REQ-EXERCISE-1: the library (`/app/exercises`) lists the catalog and the person's own exercises by body part (chest, back, shoulders, arm, leg, abs) and, inside it, by muscle. The body part comes from the main muscle and is not stored. Searching for a body part or a muscle finds its exercises. It opens from the routine and from the profile, and an exercise can be added to a workout day from there.
- REQ-EXERCISE-2: a personal exercise has a name, equipment, one main muscle, optional helper muscles, a measure (reps or seconds) and whether it is done one side at a time.
- REQ-EXERCISE-3: once it has logged sets, only the name and the muscles can change: another equipment, measure or side would make the old sets mean something else.
- REQ-EXERCISE-4: it can be deleted only while it is in no day of the routine and has no logged sets, so the history never loses a name.
- REQ-EXERCISE-5: an empty workout day can be filled with a copy of another day, with its sets and ranges. Copying never touches a day that already has exercises.
- REQ-EXERCISE-6: sets, range, scheme and warm-ups belong to the person's plan for each day, not to the exercise. They can be set while creating an exercise, for the days it joins, and the exercise sheet shows them and edits them day by day.
- REQ-EXERCISE-7: each exercise of a day can carry a short execution cue (up to 200 characters), written by the person or their coach and shown under the name while training. Techniques (partials, myo-reps) are not modelled.
- REQ-EXERCISE-8: an ADMIN edits the catalog exercise itself, for everybody and only online. Only the name and the muscles, because other people may have logged sets with it.
- REQ-EXERCISE-9: editing a catalog exercise makes a version of the person's own; the catalog does not change for anybody else. In one step the version takes its place in the routine and keeps the logged sets and the settings, so progress does not start over. The library shows the version instead of the catalog exercise while both have the same name and equipment.
- REQ-EXERCISE-10: the catalog starts with the common gym exercises of each body part, about 100, chosen against the [most logged ones](https://www.strengthlog.com/most-popular-exercises/) and an [exercise directory](https://www.strengthlog.com/exercise-directory/). Smith machines count as machines: what is logged is the number on them. There is no adductor muscle in the app, so hip adduction counts as glutes.

## Progress, from general to specific (REQ-PROGRESS)

- REQ-PROGRESS-1: strength is read in three levels: the whole body, a body part and an exercise. A filter with every body part is always visible, and a list beside the chart opens each exercise. The level stays in the URL.
- REQ-PROGRESS-2: kilograms of different exercises are never added or averaged. The whole body and a body part show the median percentage change of their exercises against their first time in the period, week by week; during the first week, day by day. An exercise counts from its second time, so a new one does not pull the line towards zero. While no exercise has been repeated on another day there is no strength change to compare, and no 0 % is shown: the same panel, with the same chart and list, shows the sets accumulated day by day, says how many there are, and explains that repeating an exercise brings the strength line. An exercise trained on one day does the same under its current mark. What has no comparison yet appears in the list with its sets.
- REQ-PROGRESS-3: the period filter at the top is the only way to move in time; each title is calculated from what that period shows.
- REQ-PROGRESS-4: panels keep their height, and charts and lists fill the panel they are in. Workouts, exercises (also the list of the day in "Hoy", which keeps the current one in view) and raw numbers scroll inside their panel, however many there are.
- REQ-PROGRESS-5: body weight is one record per day, shared by the routine setup, the profile and the progress screen: changing it in one place changes it everywhere.
- REQ-PROGRESS-6: only the profile, not the progress screen, shows the streak of met weeks, the longest one, this week and the calendar, with the rules of the streak: rest days never break it and a declared pause freezes it.
- REQ-PROGRESS-7: an exercise done with body weight alone, and with no known fraction of it (hanging leg raises), is measured by its most reps in a set. An estimated 1RM of 0 kg is never shown.
- REQ-PROGRESS-8: the period filter governs every panel and figure of the progress screen: met weeks, workouts, sets, strength, body weight (its title too), sets per muscle and the list of workouts. In the first week, with no finished week yet, the first figure is the current week.
- REQ-PROGRESS-9: the progress screen looks the same on the first day as after months, and the same as the sample on the home page: strength and body weight at full width, sets per muscle and workouts below, side by side. A weight goal far from the recorded weights is written at the edge of the chart instead of stretching its scale, which would flatten the line.

## Body weight in exercises, and the weekly weigh-in (REQ-WEIGH)

Story: US-17.
- REQ-WEIGH-1: in exercises that move body weight (pull-ups, dips, assisted machines), each session uses the body weight the person had then: the 7-day average that ends on the last weigh-in on or before that day. With no earlier weigh-in, the first later one is used. A gap between weigh-ins never breaks the progression line, however long it is.
- REQ-WEIGH-2: only when the person has never logged a weight are those sessions left out of the statistics, and the screen asks for it. The suggestion of the day never waits for a weight: it progresses by reps and added load.
- REQ-WEIGH-3: "Hoy" reminds the person to weigh in when the last weigh-in is 7 days old or older, or missing. One line with two actions: log it there, or not this week, which hides it for 7 days. It never shows during an open workout and never blocks anything.
- REQ-WEIGH-4: the reminder can be turned off in the profile. This choice and "not this week" stay on the device, also after signing out (as in REQ-NOTICE-3).
- REQ-WEIGH-5: on a day when the weigh-in is due, the daily push adds it to its text. The service worker decides it from local data, so the push still carries no payload.
- REQ-WEIGH-6: one weigh-in a week is enough, and the app never asks for more. The weekly rate is the straight line that best fits the weigh-ins of the last 6 weeks, and needs 3 of them across 14 days or more. From it come the estimated date of the goal and a dashed projection of up to 4 weeks on the chart. Weighing more often is welcome and only makes it steadier.
- REQ-WEIGH-7: with a phase open, the weight chart draws the expected weight next to the real one, from the weight when the phase started: at the middle of the range of REQ-WEIGH-8. Every 4 weeks of the phase it starts again from the real 7-day average of that moment, so it stays realistic; what was expected before is never rewritten by newer weigh-ins. With a goal it never passes it. Moving over the chart (future included) shows the expected weight of each date. It is information, not a diet prescription.
- REQ-WEIGH-8: with a phase open, one weight message at a time, about the pace and never about the weight of one day. The pace is the slope of a linear regression (Theil-Sen, so one odd weigh-in does not move it) over the weigh-ins since the phase started, at most the last 21 days, in % of the 7-day average per week, shown also in kg. It needs 6 weigh-ins across 14 days or more since the phase started (and 14 days inside the window); before that it only says there is not enough data. Changing phase starts again. Target ranges in % per week: bulk, beginner and intermediate +0.25 to +0.5 (Iraki, Fitschen, Espinar and Helms 2019, Sports 7(7):154); bulk, advanced +0.1 to +0.25 (app convention, the source only says "more conservative"); cut −0.5 to −1 (Helms, Aragon and Fitschen 2014, JISSN 11:20); maintain −0.25 to +0.25 (app convention). In a cut that is faster than the range, `FAST_LOSS_WITH_STRENGTH_DROP` replaces the message when its conditions hold on adjusted relative strength. The detail holds the 4-week projection (current average plus the range, always as two numbers, to 0.1 kg), the pace in % and the goal date; the panel title stays "Peso corporal". No message uses words of failure or blame, mentions food amounts, calories or macros, or claims to know the diet.
- REQ-WEIGH-9: the training level (beginner, intermediate, advanced; intermediate by default) is a setting of the profile (REQ-SETTINGS-3) and only changes the bulk range.
- REQ-WEIGH-10: the weekly pace of each phase has default values and each person can change them in the profile. The defaults come from the values the owner gave (2026-12-23), taken from the gender in the profile, "Hombre", "Mujer" or "Sin decir" ("Sin decir" is the initial one and keeps the ranges of REQ-WEIGH-8). Man: cut, aim of −0.45 kg a week; bulk, +0.2 to +0.4 kg a week. Woman: cut, "gradual" with no number; bulk, +0.15 to +0.3 kg a week. For everyone: maintain, "stable weight" with the ±0.25 % band. A cut is always judged with −0.5 to −1 %, widened down to the aim when the aim is slower, and never beyond 1 %: a faster aim is not accepted. What the person writes wins; then an advanced level (REQ-WEIGH-9) in a bulk; then the defaults. The choice follows the account (REQ-SETTINGS) and no one else sees it.
- REQ-WEIGH-11: in a bulk, the message about going up too fast appears only when the pace has been over the range for 3 weeks in a row (checked today, 7 and 14 days ago). Before that the message only says the pace and that it is early to tell.

## In-app notices and pending sets (REQ-NOTICE)

- REQ-NOTICE-1: "Avisos" in the main navigation (phone and computer) opens a small sheet with what is waiting now, computed on the device: the open workout with the sets left, a workout that closed by itself, and the weigh-in that is due. Each line goes to where it is solved. A change made by a coach in the last 14 days and a change the server rejected (with its support code) are notices too. A notice leaves by itself when it is solved. Push notifications are REQ-PUSH.
- REQ-NOTICE-2: during a workout, the count of sets opens the list of its exercises with the sets done of each, on any screen size; touching one goes to it.
- REQ-NOTICE-3: a notice is unread or read. Opening it, or "Marcar todo como leído", makes it read; it can also be deleted. The mark on the icon counts only unread ones. Deleting hides that occurrence, not its cause: next week's weigh-in is a new notice. This state is of the device and is not synced: it would cost writes for something each device computes again. It outlives the sign-out, so signing back in on the same device does not bring back what was read or deleted; deleting the account erases it. The last 50 marks are kept.

## Warm-up sets (REQ-WARM)

- REQ-WARM-1: warm-ups are percentages of the working weight, so they are never as heavy as the work sets (except REQ-WARM-10); REQ-GYM-8 also applies.
- REQ-WARM-2: automatic ramp. Compound (the exercise has helper muscles) that opens its muscle: 40×8, 60×5, 80×3, plus 90×1 when the range tops at 5 reps or fewer; a light barbell work weight (at most twice the bar): 50×8, 75×3. A later compound of the same muscle: 70×4. Isolation that opens its muscle: 60×8; later isolation: none. Assisted and timed exercises: none.
- REQ-WARM-3: warm-ups are decided inside each exercise, next to its sets: automatic or 0 to 4. That is the only place; there is no general setting. The plan shows which ones it gives today, with their weights. The exercise is edited from "Mi rutina" and from "Ejercicios", never in the middle of the workout: there, the warm-ups can only be skipped (REQ-WARM-9). Editing an exercise shows the same fields as creating it: days, warm-ups, sets, rest and cue, each day with its own values.
- REQ-WARM-4: a workout is one line of steps: the warm-ups first and then the working sets, in the same table and with the same big button. Each warm-up shows its weight, reps and plates and can be saved with another weight or reps. They never block: saving a working set moves on without the warm-ups left behind.
- REQ-WARM-5: warm-ups are there to prepare, not to tire. A warm-up heavier than 60 % of the work weight asks at most 5 reps, and above 75 % at most 3 (this only happens when the empty bar is the floor). They never count for progression, records, volume or consistency: a session with only warm-ups is `DISCARDED`.
- REQ-WARM-6: an exercise with warm-ups and no known weight asks first for the working weight of the day, because the warm-ups come from it. It is kept on the device for that day and is not a logged set.
- REQ-WARM-7: withdrawn on 2026-12-23 (owner decision). The general "Aproximaciones" setting of the profile hid what each exercise already says.
- REQ-WARM-8: in a deload week (REQ-ENG-10) an exercise keeps half its warm-ups, rounded up, worked out over the same work weight: 4 or 3 become 2 (50×8, 75×3), 2 become 1, 1 stays, none stays none. The weight does not go down that week, so the body still needs to get there; the volume does. Nothing is ever added to what the routine has.
- REQ-WARM-9: the warm-ups of an exercise can be skipped for the day with one tap, also before choosing the working weight, and brought back while no working set is saved. Skipping stays on the device, does not change the routine and has no effect on progression.
- REQ-WARM-10: when the work weight is the empty bar there is nothing lighter to load, so the ramp is one set of 3 reps with the empty bar. It is the only warm-up as heavy as the work.
- REQ-WARM-11: a warm-up is rounded like any other weight that goes down (REQ-GYM-15), so a gap between the weights already used never leaves it far below its percentage. If the machine does not have that weight, the person saves the one it has (REQ-WARM-4).
- REQ-WARM-12: in an exercise that also moves the body (weighted pull-ups or dips) the percentages are of the whole load, body included. The body alone is the floor, like an empty bar, and the reps go down when it is already close to the work. Without a known body weight there is one warm-up: 3 reps without added weight.

- These numbers are a practical convention; the evidence on how many warm-up sets are best is limited and the app claims no injury prevention.

## Rest between sets (REQ-REST)

Owner decision, 2026-12-25: the app says how long to rest. It replaces the earlier decision to leave a rest timer out.

- REQ-REST-1: each exercise of the routine has its rest: automatic, a time chosen by the person (15 seconds to 10 minutes) or none. It is decided next to its sets, travels with the routine and is shown in the workout before starting.
- REQ-REST-2: automatic rest: 3 minutes when the range tops at 5 reps or fewer, 2 minutes in a compound (the exercise has helper muscles) and 1:30 in isolation and timed exercises. Between warm-ups there is no countdown: changing the plates is enough. After the last one, 1 minute, or less if the person chose less. The plan shows the time that applies and lets it be changed there.
- REQ-REST-3: saving a set starts the countdown on its own, above the big button. It counts from the time the set was saved, so it survives closing the app. It says when it is over, with a vibration where the device has one.
- REQ-REST-4: it never blocks: the next set can be saved at any time and the countdown can be skipped. There is none between the two sides of the same set, nor after the last set of the workout. Resting more or less than suggested changes no suggestion.
- REQ-REST-5: when the rest ends and the person is in another app or tab, the device shows one quiet notification: it never repeats or insists. It is made by the device, without the server or signal, so it needs no account. The timer offers it once ("Avísame si estoy en otra app"), and coming back removes it. On leaving the app, the page hands the wait to its service worker, which the browser keeps apart from the page, for up to 4 minutes and 50 seconds: Chromium stops any longer task at 5. It is best effort: it works on a computer, on Android the phone can still suspend the whole browser, and an iPhone pauses it, so it is not offered there. Making it reliable needs a push at the exact second ([ADR-016](../adr/ADR-016-rest-over-notification.md), proposed).

Evidence, found through PubMed:

- Resting more than 60 seconds gives a small benefit for muscle growth, with no appreciable difference beyond 90 seconds ([Singer 2024](https://doi.org/10.3389/fspor.2024.1429789)).
- With 50 to 90 % of the 1RM, 3 to 5 minutes allow more reps over several sets and gave larger gains in absolute strength ([de Salles 2009](https://doi.org/10.2165/11315230-000000000-00000)).
- A review of randomized trials found no clear difference in 1RM between longer and shorter rest, and did not establish that they are equal ([Men 2026](https://doi.org/10.3389/fphys.2026.2032957)).

We found no study in PubMed that compares rest times between light warm-up sets or before the first working set. The trials only fix one, 2 minutes ([Enes 2025](https://doi.org/10.1016/j.smhs.2025.08.002)) or 3 ([Ribeiro 2020](https://doi.org/10.3390/ijerph17186882)), so that rule follows the practice of coaches: [StrongLifts](https://support.stronglifts.com/article/87-warmup) and [Barbell Logic](https://barbell-logic.com/resting-for-strength-gains/) ask for no significant rest, a [Barbell Medicine coach](https://forum.barbellmedicine.com/t/how-much-rest-between-warm-up-sets/982) says there is no standard amount and, when short on time, rests only while loading the next weight, and [A Workout Routine](https://www.aworkoutroutine.com/warm-up-sets/) suggests 45 to 60 seconds and the full rest after the last one. The app keeps that last rest at 1 minute because its warm-ups are capped so they do not tire (REQ-WARM-5).

The exact times are conventions of the app inside those ranges.

## Personal records (REQ-RECORD)

- REQ-RECORD-1: a set is a record when its estimated 1RM (Epley, in kg) is strictly above the best of every earlier session of that exercise. Timed exercises compare seconds. Machines and cables compare inside the same gym (REQ-GYM-5).
- REQ-RECORD-2: the first session of an exercise sets no record: there is nothing to beat. Warm-ups and discarded sessions never count; `INCOMPLETE` and `AUTO_CLOSED` sessions do.
- REQ-RECORD-3: at most one record per exercise and session, on its best set. On a tie, the first one.
- REQ-RECORD-4: single-side exercises use the weaker side and wait until both sides are logged.
- REQ-RECORD-5: exercises that move body weight use the same body weight (the last one logged, however old) for old and new sets, so gaining weight is never a record. Without that weight, or when assistance cannot be converted into load, no record is announced.
- REQ-RECORD-6: records are calculated from the logged sets and never stored, so correcting or removing a set also corrects the record. The celebration takes under a second, plays only right after the set is saved, and never moves the next button.

## Settings of the person (REQ-SETTINGS)

Owner decision, 2026-12-23: what the person tells about themselves follows the account to every device.

- REQ-SETTINGS-1: gender, level, since when they train, and the weekly weight pace are one row per person (`profileSettings`), written on the device and synced like everything else; the latest change wins. Without an account they stay in the browser and move to the account on sign-in.
- REQ-SETTINGS-2: they are in the export and are erased with the account. Neither admins nor coaches receive them.
- REQ-SETTINGS-3: "Entrenas desde" asks only month and year, optional, also from before using the app. While the person has not chosen a level it gives it: under 6 months beginner, under 24 intermediate, from there advanced. A level chosen by hand wins. Without either, intermediate. The cuts are approximate. 6 months is the ACSM position stand's own line: intermediate is about 6 months of consistent training and advanced is years ([2009](https://doi.org/10.1249/MSS.0b013e3181915670)). 24 is the smallest "years", and matches when strength gains flattened, after 1 to 2 years, in 14,690 people training once a week ([Steele et al., 2022](https://pure.solent.ac.uk/en/publications/long-term-time-course-of-strength-adaptation-to-minimal-dose-resi/), observational). The ACSM also calls novice someone who has not trained for several years: that person chooses the level by hand.
- REQ-SETTINGS-4: the account export also carries the reminder time and how many browsers receive it, without their keys.
- REQ-SETTINGS-5: the streak is always at the top of the profile, also before the first workout. Below it, the profile is a list of short rows, each with its current value, that open to change it. Groups: body, about you, training, account, app and data, with no group over seven rows ([Android settings guidelines](https://source.android.com/docs/core/settings/settings-guidelines): show the value at a glance, group related settings, avoid more than 10 to 15 on one screen).

## Data check (REQ-DATA)

- REQ-DATA-1: with an account, the sync sheet (REQ-SIGNIN-13) compares how many records of each kind the device and the server have (`GET /v1/sync/stats`). It syncs first and compares after, on opening and on "Sincronizar ahora", never on its own. There is no separate screen.
- REQ-DATA-2: what is waiting to be sent is said apart, so a difference that solves itself is not read as a loss. With a real difference, "Volver a traer todo" downloads the account again without deleting what is not sent.
- REQ-DATA-3: every record the server rejected is kept with what it was, its reason in words, its date and its support code. Each one can be sent again or removed from the list. They appear in the sync sheet, only when there are any, and the rejected notice opens it. The device keeps the last 50.

## Daily reminder (REQ-PUSH)

Story: US-11. Architecture decision: [ADR-008](../adr/ADR-008-web-push-without-library.md).
- REQ-PUSH-1: the job runs every hour and wakes only people whose chosen local hour matches and who have a plan for today.
- REQ-PUSH-2: the push carries no payload. The service worker builds the Spanish text ("Hoy toca …" or "Hoy descansas") from local data and the i18n catalog, and shows a generic text if local data is missing.
- REQ-PUSH-3: a subscription is only accepted for an allow-listed push-service host over HTTPS (protection against SSRF). Chromium builds that are not the stable channel, such as Brave on some Android phones, use Google's `jmt17.google.com`, so that exact host is allowed too. A `404` or `410` on send deletes it.
- REQ-PUSH-4: without VAPID keys configured the API only logs; it never fails to start.
- REQ-PUSH-5: the profile, with an account, has "Aviso diario" with its hour (06:00 by default). The browser permission is asked only when turning it on. Turning it off removes this device only; the hour is one per person. It needs a connection and is never queued; an error is said and the switch stays as it was.
- REQ-PUSH-6: signing out removes the subscription of the device, so nobody else using it gets the notices. Touching a notice opens "Hoy".
- REQ-PUSH-7: the public VAPID key reaches the web at build time (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`). Without it the setting is not shown. A browser that cannot receive notices (an iPhone without the app installed) says how to get them.
- REQ-PUSH-8: notices have a drawing of Matías (with a bar on training days, asleep on rest days, with a scale when the weigh-in is due) and a one-colour badge for the Android status bar. The title says what is planned; the phrase below changes every day. iPhone always shows the app icon instead.
- REQ-PUSH-9: turning the notice on shows one right away, so a silenced phone is noticed at once. If it cannot be turned on, the person is told which case it is: permission not given yet, notifications blocked, or a browser that cannot reach its push service (Brave has it off by default). If the server refuses it, the message carries the support code.

## Data policy consent (REQ-CONSENT)

Story: US-12 (Ley 1581 de 2012).
- REQ-CONSENT-1: the person accepts the current data policy once, from the app, right after the first sign-in. `GET /v1/me` says whether they accepted and which version is required (`consent.requiredVersion`).
- REQ-CONSENT-2: `PUT /v1/me/consent` with `{"version": "<required version>"}` stores the version and the time. It is idempotent: repeating it leaves the same result. A version other than the required one is `422 VALIDATION_FAILED`.
- REQ-CONSENT-3: until the person accepts the required version, every `/v1/**` route except health, `GET /v1/me` and `/v1/me/**` answers `403 CONSENT_REQUIRED`. Export and account deletion never depend on consent.
- REQ-CONSENT-4: publishing a new policy means changing the required version (`MATIAS_CONSENT_VERSION`); everyone is asked again. An empty value turns the check off (tests only).
- REQ-CONSENT-5: the acceptance is cached in memory per instance, like the user id, so the check costs no database query after the first request.
- REQ-CONSENT-6: the full policy is public at `/privacy`, linked from the footer, the profile and the consent step. The consent names the sensitive data (body weight and training history) and says it is optional, because the app works without an account. Both legal pages show their version and stay out of search engines until the legal review. The contact address comes from `PRIVACY_CONTACT` and never travels in readable form: the page's HTML and scripts carry it encoded, and one tap on "Copiar correo", also in the terms where they invite people to write, copies it. It is only written on the page if the browser cannot copy, so address harvesters do not find it; real accounts need it set and the text reviewed by a lawyer.
- REQ-CONSENT-7: terms of use are public at `/terms`, linked next to the policy. On the first sign-in there are two required boxes: the terms, and the express data authorization. The accepted version covers both texts.
- REQ-CONSENT-8: both texts speak as "el equipo de M.A.T.I.A.S." and are broad where they protect the team and brief elsewhere (owner decision, 2026-12-23): no list of rights or complaint routes, only the reference to article 8 of Ley 1581, and no promise that is not required. Nothing denies a right: such a clause has no effect (Ley 1480 arts. 42 and 43). Before real accounts open, a lawyer reviews them and the policy names the person or company responsible, with address, email and phone (Decreto 1377 art. 13).
- REQ-CONSENT-9: minors use the app only with the authorization and supervision of a parent or legal guardian, who accepts both texts for them and answers for the use (owner decision, 2026-12-23). The terms box states it. The declaration alone may not be enough: Ley 1581 art. 7 and Decreto 1377 art. 12 ask for the guardian's authorization, so the admin should have it before inviting a minor.

## Coach (REQ-COACH)

Stories: US-30, US-31. Architecture decision: [ADR-012](../adr/ADR-012-coach-relationship.md).
- REQ-COACH-1: linking uses a code. The athlete taps "Generar código": 8 Crockford base32 characters, valid 24 hours, single use. A new code replaces the old one. Lower case, spaces, hyphens and the look-alikes O, I and L are accepted when typing it.
- REQ-COACH-2: the coach types the code, which creates a `PENDING` request and consumes the code. The athlete sees it in the profile and accepts or rejects it. Only accepting makes the link `ACTIVE`. Redeeming a new code for a link that already exists returns that link.
- REQ-COACH-3: accepting is the explicit authorization (Ley 1581, health data): the date and the version of the text are stored, and an unknown version is `422 VALIDATION_FAILED`. Either side can end the link at any time (`REVOKED`). The text needs a legal review before the app opens to more people.
- REQ-COACH-4: a code that does not exist, expired, was used or is one's own answers `404 COACH_CODE_INVALID`. Five well-formed failures per hour and person; the sixth attempt is `429 TEMPORARILY_BLOCKED`, even with a correct code.
- REQ-COACH-5: with an `ACTIVE` link the coach reads routine, sessions, sets, body weight and progress, and edits `routine`, `routineDay` and `routineExercise`. The coach cannot log sets, sessions or body weight, see other athletes, or export or delete the account. Pause periods are never sent to a coach. A coach cannot change the visibility of a routine: the server keeps the athlete's value, and a routine created by a coach is private.
- REQ-COACH-6: every coach edit is audited in the same transaction: who, when, and the row before and after. An edit that changes nothing leaves no entry. The athlete reads the list, newest first; a coach cannot. Conflicts follow the normal `clientUpdatedAt` rule.
- REQ-COACH-7: everything is on demand: 3 requests per link, no polling. Expired codes and old failures are removed by the daily cleanup.
- REQ-COACH-8: no active link (never, pending, ended or unknown person) is always `404 COACH_LINK_NOT_ACTIVE`.
- REQ-COACH-9: many to many, without a cap. Ending one link does not affect the others, and coaches do not see each other.
- REQ-COACH-10: links and the change list are part of the export. Deleting the athlete's account deletes them. Deleting the coach's account ends the links; the athlete keeps the change list without the name.
- REQ-COACH-11: the web screen `/app/coaches` (signed-in only; otherwise not found) creates and redeems codes, accepts, rejects and ends links, and lists the changes. The authorization text there is version 2026-12, pending legal review. Each active athlete opens the screen of REQ-COACH-12.
- REQ-COACH-12: `/app/coaches/athlete` shows the coach one athlete's routine (editable: name, days, exercises and plan) and progress (read only), with the same screens the person uses for their own. It opens only after the server confirms the active link. The coach's device keeps that data in a database of its own, apart from the coach's data, and deletes it when the link ends or on sign-out. A line says whether the changes are already saved in the athlete's account.
- REQ-COACH-13: a coach's edit is a normal change of the routine and stays until someone changes it again. When a coach has edited it, the routine says who changed it last and when ("Última modificación"), linked to the change list. The change list has no expiry; only deleting the athlete's account removes it.

## Sharing: Huellas and PDF (REQ-SHARE)

- REQ-SHARE-1: everything is made on the device, with or without an account and without signal. No image or document is uploaded: it leaves only through the share menu or the download of the person.
- REQ-SHARE-2: "Huellas" are vertical images (1080×1920) for a story, opened from the progress screen: "Mi huella", the last workout, the heaviest barbell set drawn as the loaded bar, weeks in a row, overall strength, the exercise that improved most, sets, and change of body weight. Each says one thing, in the first person, with its own chart drawn from the data of the person and up to three supporting figures. The last workout has one from the first day; the others appear when there is enough data to say them. They follow the period and the body part chosen in Progreso, and the sheet says so; the time in the phrase is counted from the data inside that period. The last workout is always the most recent of the period, and the weeks in a row are always the current ones. "Mi huella" is the paw of Matías made of dots, and the last workout is one large circle of them that leaves the image by the right. There are always 110 dots, shared out among the repetitions (5 seconds count as one), larger with more weight, and the size changes with the exercise, or with the set when there is only one exercise. They are few, solid and apart on purpose: large, crowded groups of circles make people with trypophobia uncomfortable (doi.org/10.1038/s41598-024-67002-z, doi.org/10.1038/s41598-024-55149-8). This lowers the discomfort but does not remove it. Dots go in the order of the workout, or by body part and exercise in "Mi huella", from the center of each pad out, each turned by the golden angle from the one before: that gives the Fibonacci spirals of a sunflower. The rotation, the side and the lean of the paw come from the first workout of the person. Human fingerprints and nose prints were tried and discarded: the first all look alike and the second is not read as a print. "Constancia" is a trail of solid paws walking up under the number, one per met week in a row, the oldest fainter. It never has more than the last 16, so they stay large and apart and the image costs the same after ten years; the number says the total. It shows only what was achieved, never empty days. Huellas are only light or dark, alternating, never blue, and they follow the theme of the app: the first one matches it, and with the other theme each dark one comes out light and each light one dark. Each one has its own composition and one thing that catches the eye; they share only the name, the date, the braid and the signature. What must be read stays out of the 250 px that Instagram can cover above and below, and drawings may reach the edge. The bar is seen from closer when its plates are small, or when it has none, so it always fills its space: a light weight is shown with the same pride as a heavy one, which still shows more and larger plates. The same data always gives the same drawing.
- REQ-SHARE-3: a Huella never asks anyone to join and carries no link or code: only Matías and the name. The routine one says "Yo entreno con Matías" without explaining who he is. Under the heading runs the braid of the person, one crossing per workout, without explaining it. People value telling something about themselves ([Tamir 2012](https://doi.org/10.1073/pnas.1202129109)), and curiosity makes people spend effort to find an answer ([Kang 2009](https://doi.org/10.1111/j.1467-9280.2009.02402.x)); that this brings more people is an assumption of the app, not a finding of those studies.
- REQ-SHARE-4: body weight shows only the change, never the weight, also in its chart, says nothing about looks and treats going up and down alike. Harm of social media to body image is documented in adolescents ([Mazzeo 2024](https://doi.org/10.2147/PRBM.S410600)). Nobody is compared with anyone else.
- REQ-SHARE-5: the routine in use can be exported as a PDF with its days, exercises, sets, repetitions, scheme and notes, and with the mark of the app. It never carries weights lifted, history or body weight.
- REQ-SHARE-6: "Informe en PDF" is a sober document for a doctor or a coach, for the period of the filter. The person chooses what goes in: strength, body weight and routine. It says that the data was recorded by the person, that the maximum is an estimate and that it is not a medical document.
- REQ-SHARE-7: the text of the PDFs can be selected and searched. A coach looking at an athlete does not get these buttons.
- REQ-SHARE-8: the routine is shared from Rutinas with one button and two choices: an image for a story, "Yo entreno con Matías", with every day of the week, or the PDF of REQ-SHARE-5. Neither needs a workout.

## Public site: search, assistants and reserved mode (REQ-SITE)

- REQ-SITE-1: a production build needs its public address (`NEXT_PUBLIC_SITE_URL`); without it the build stops, so a local address can never be published in the canonical links, the sitemap or the share image. An address without https is built but asks not to be indexed.
- REQ-SITE-2: every public page has its own title, description, canonical address, Open Graph data and a share image of 1200×630. The card of the home page presents the app in its own words, signed by the author at the end; the page title keeps the name for search engines.
- REQ-SITE-3: `robots.txt` lets search engines and the assistants that visit for a person read the public pages, and asks the crawlers that collect text to train models to stay out. It also states it as `Content-Signal: search=yes, ai-input=yes, ai-train=no`. The terms forbid training, bulk copying, probing the service, and using the site, the app or its code to have a tool, artificial intelligence included, remake it as another product. `/llms.txt` sums up the app for assistants, with the same conditions. These are requests that serious companies honour, not a lock: what protects the data is that nothing personal is on the public site and the API asks for a session ([ADR-006](../adr/ADR-006-security-model.md)).
- REQ-SITE-4: `/changelog` tells in plain words what changed, newest first.
- REQ-SITE-5: reserved mode (`SITE_MODE=reserved` at build time) replaces the public pages by a short one with "Iniciar sesión" (a device with an open session sees the whole site), keeps the terms and the policy, asks not to be indexed, empties the sitemap and asks for a session before opening the app on a device that has never had one. A device that already had an account keeps training offline. It is chosen by hand in the `site-mode` workflow.
- REQ-SITE-6: the home page and the profile (group "La app") have an "Instalar app" button. It opens the browser's own install dialog; on iPhone and iPad, where a page cannot open it, it shows the steps in Safari. It is hidden inside the installed app, once installed, and in browsers that offer no way to install. On iPhone it stays in Safari after installing, because Safari does not tell the page.
- REQ-SITE-7: the public site presents its author first and the app second, so that someone searching the author's name can find them and get in touch. `/about` is the author's page: the name as title and heading, what mattered to solve in the app, the tools the author works with, and at the end the repository, their GitHub and LinkedIn profiles and the contact address behind a button (never written in the HTML), described with `ProfilePage` and `Person` structured data. It never asks for work: the page shows the work and lets people decide to write. It says what the app does and not which service or version runs each part. The story of Matías stays on the same page. The home page is still about the app, names the author in its title and section, and its structured data links to the same person. `/llms.txt` says who the author is.
- REQ-SITE-8: what the phone paints around the installed app follows the theme seen in the app. The top bar changes at once. Android paints its bottom bar and the opening screen from the manifest, which holds a single colour, so there is one manifest per theme (`/manifests/light.webmanifest`, `/manifests/dark.webmanifest`) with the exact colour of the app menu, and the page links the one in use. The opening screen shows only Matías on that colour, without the blue square of the home-screen icon. After changing the theme, the browser refreshes an installed app on its own schedule (Chrome checks at most once a day); installing again is immediate. Samsung Internet draws a white frame around any `maskable` icon on opening, so its two manifests leave it out. iPhone paints the app up to the edge and does not build the opening screen from the manifest, so the page gives it an image of the exact size of its screen.

## When a screen fails (REQ-ERROR)

- REQ-ERROR-1: if a screen breaks, the person sees a calm message, that what they logged is still on the device, a button to try again and a way back to Hoy. Never a stack or a technical text.
- REQ-ERROR-2: it shows a support code (`MAT-` and 6 characters) made on the device. The same code goes to the browser console with the error.

## Quality (REQ-QUALITY)

How well the system must work, and what checks it. "In production" means it can only be measured once it is deployed.

| ID | Quality | Target | How it is checked |
| --- | --- | --- | --- |
| REQ-QUALITY-1 | Cost | USD 0.00 every month | Hourly guardian, burst alarm and budget ([ADR-002](../adr/ADR-002-zero-cost-aws.md)); the bill, in production |
| REQ-QUALITY-2 | Reliability | No set is lost or duplicated | End-to-end tests with double taps and without network; the data check (REQ-DATA) |
| REQ-QUALITY-3 | Offline | Nothing done in the gym needs the network | End-to-end tests without network |
| REQ-QUALITY-4 | Sync | 99 % of the pushes confirmed with one retry at most | In production |
| REQ-QUALITY-5 | Speed of the API | p95 under 300 ms when warm, with five people training at once and one abusive client | Load test, every night |
| REQ-QUALITY-6 | Speed of the engine | A suggestion in under 2 ms, with five years of history | Benchmarks of the engine |
| REQ-QUALITY-7 | Speed of the web | LCP under 2.5 s, INP under 200 ms, CLS under 0.1; Lighthouse at least 90 in its four categories | Lighthouse in every pull request; real visits, in production |
| REQ-QUALITY-8 | Accessibility | No automatic violation on any main screen, and text contrast of at least 4.5:1 | axe in the end-to-end tests; contrast tests of the design tokens |
| REQ-QUALITY-9 | Privacy | Nobody reaches the private data of someone else, except a coach the person authorised | Permission matrix, one test per role and route ([ADR-006](../adr/ADR-006-security-model.md)) |
| REQ-QUALITY-10 | Portability | Everything runs without a cloud account, and the domain never imports a cloud SDK | Integration tests on PostgreSQL; architecture tests ([ADR-004](../adr/ADR-004-aurora-dsql-postgres-sql.md)) |
| REQ-QUALITY-11 | Clear errors | Every error has a message in Spanish and a support code, and never a technical text | A test compares every `ErrorCode` with its message ([catalog](../error-catalog.md)) |
