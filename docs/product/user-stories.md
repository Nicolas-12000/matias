# User stories

Format: *As a (who), I want (what), so that (why).* Each story lists acceptance criteria that a test can check. IDs are stable; requirements link back to them.

## Lifter

**US-01 Log a set without network.** As a lifter, I want to log weight and reps in the gym with no signal, so that I never lose a set.
- The set is stored on the phone and shows as "pending sync".
- When the network returns, it syncs once and no set is duplicated or lost.
- Tapping the button twice leaves one set.

**US-02 See today's plan.** As a lifter, I want the app to propose today's routine day, so that I start training in one tap.
- It proposes the day of the week, and lets me pick another day.
- A rest day says so and still lets me train.

**US-03 Know what to lift.** As a lifter, I want a suggested weight and reps for every set, so that I progress without keeping a spreadsheet.
- The suggestion comes from my own last session (double progression).
- It never lowers the weight on its own, except coming back from a break of 21 days or more, calibrating a new exercise, or a deload I activated; any other drop (reset, failed jump) is a suggestion I confirm with one tap.
- A big jump is staged one set at a time instead of failing the rep range.

**US-04 Warm up right.** As a lifter, I want automatic warm-up sets, so that I do not calculate percentages between sets.
- They are computed from the working weight and my equipment profile, are always optional, and never count for progression or records (ticked ones are stored apart).

**US-05 Get warned, not blocked.** As a lifter, I want on-screen alerts when something leaves the plan (reps under range, missing sets, stall), so that I notice early.
- Alerts never block logging. Texts are friendly and in Spanish.

**US-06 Follow my body.** As a lifter, I want to log my body weight and choose a phase (cut, maintain, bulk), so that progress is read in context.
- In a cut, holding loads while body weight drops counts as progress.

**US-07 Fix the past.** As a lifter, I want to edit or delete sets from past sessions, so that mistakes do not pollute suggestions.
- Suggestions recalculate after every change.

**US-08 Take a break or a deload week.** As a lifter, I want to declare a deload week or a pause, so that the app adapts and my streak is not punished.
- The deload week shows its sets, reps and weights before I accept it, and my routine comes back untouched when it ends.
- Paused training days leave the goal of the week. If I meet what is left, the week counts; if I do not, my streak freezes instead of breaking.
- I can pause today with one tap and undo it, plan several pauses, and add one I forgot.

**US-09 Try without an account.** As a visitor, I want to use the app without signing up, so that I can judge it first.
- Everything stays in the browser, with a visible notice, and nothing reaches the API.

**US-10 Copy a public routine.** As a lifter, I want to copy a routine another person published, so that I can start from something proven.
- The copy is independent: editing it never changes the original.

**US-11 Daily reminder.** As a lifter, I want a notification saying "Today is Lower B" or "Today you rest", so that I remember.
- I choose the hour and can turn it off.

**US-12 Own my data.** As a lifter, I want to export all my data and delete my account, so that I stay in control (Ley 1581).
- Export returns everything I own; deletion removes my data and my identity-provider user.

**US-13 Change or recover my password.** As a lifter, I want to change my password and to recover it if I forget it, so that I never get locked out.
- The API never sees a password (identity provider handles it). Recovery gives the same message whether or not the account exists.

**US-14 Use more than one gym.** As a lifter, I want to set my plates, bar and dumbbells once and train in another gym, so that suggestions use weights that exist and machines of another gym do not pollute my history.
- Barbell and dumbbell progress carries across gyms; machines have their own history per gym.

**US-15 Never lose a half-logged workout.** As a lifter, I want an open workout to survive and to be finishable or reopenable, so that forgetting to tap "finish" does not break my progress.
- One open workout at a time; auto-closed after 2 hours idle; reopen for 72 hours; incomplete workouts count for my streak.

**US-28 Know how long to rest.** As someone training, I want the app to tell me how long to rest and count it for me, so that I start each set recovered without watching a clock.
- The countdown starts when I save a set and I can skip it or go on at any time.
- I choose the rest of each exercise, or let the app decide.
- If I do not want to warm up today, one tap skips the warm-ups.

**US-16 Get in by invitation.** As a person invited to the app, I want to sign in with the temporary password I received, choose my own and accept the data policy, so that my account is mine from the first minute.
- There is no sign-up button; I can change my name, email and password, and recover my password by code, whenever I need to.

**US-17 Keep my body weight up to date.** As a lifter, I want a weekly reminder to weigh in, and my pull-ups and dips measured with the weight I had that day, so that my progression stays true when my body changes.
- One tap to log it or to skip this week; I can turn the reminder off.

**US-29 Know what number to write.** As someone doing pull-ups, push-ups or assisted machines, I want the app to say whether it expects the added weight or the assistance, so that I do not add my own body weight by mistake.
- One line under the name says it, and the table, the button and the correction use the same word (REQ-BODYLOAD).

**US-18 Show my progress.** As a lifter, I want an image of what I achieved that is ready for a story, so that I can share it without explaining it.
- It is made on my phone, says one thing with my own data, and never shows my body weight, only its change.

**US-19 Hand over a report.** As a lifter, I want a clear PDF of my training, my body weight or my routine, so that my doctor, my coach or a friend can read it, and train with my routine, without the app.
- I choose the period and what goes in, and it says that the data was recorded by me.

**US-23 See if I am progressing.** As a lifter, I want to see my strength, body weight and sets over time, so that I know whether the plan works.
- I can go from the whole body to one exercise, and one period filter governs everything on the screen.
- Records are announced when I beat them, and a corrected set corrects its record.

**US-24 Train with my own exercises.** As a lifter, I want to create exercises and adapt those of the catalog, so that my routine matches my gym.
- My version of a catalog exercise keeps the sets I already logged, and nobody else sees it.

**US-25 Keep several routines and share them.** As a lifter, I want to have more than one routine and publish the ones I choose, so that I can switch plans and help others.
- Exactly one is in use. Publishing shows my name and my plan, never my weights or my history.

**US-26 Have everything on every device.** As a lifter with an account, I want my data on all my devices and to know what is still waiting to be sent, so that I never wonder if something was lost.
- I can compare what the device and the server have, and bring everything again without losing what is pending.

**US-27 Find what needs my attention.** As a lifter, I want one place with what is waiting for me, so that I do not have to look for it.
- What I read or deleted does not come back on that device.

## Admin

**US-20 Maintain the catalog.** As an admin, I want to create, edit and archive global exercises, so that everyone starts from a good catalog.
- An exercise that was used is archived, never deleted.

**US-21 Unpublish a routine.** As an admin, I want to hide a public routine, so that I can remove abusive content.
- I cannot see anyone's sessions, sets or body weight.

**US-22 Manage accounts.** As an admin, I want to invite, resend, disable, re-enable, change the role of and delete accounts, so that only the people I choose can use the app.
- I never see or set anyone's password, I cannot give consent for them, and I cannot see their sessions, sets or body weight.

## Coach

**US-30 Coach an athlete.** As a coach, I want to see an athlete's routine and progress and edit their routine, so that I can guide them.
- Only with a link the athlete accepted; either side can end it at any time. I can have several athletes.

**US-31 Know who changed what.** As an athlete, I want to see every change each of my coaches made to my routine, so that nothing changes behind my back.
- I can have several coaches and end each link on its own. No coach sees the others or logs anything for me.

## Visitor, owner and developer

**US-42 Find who built it.** As someone who may want to hire the author, I want to reach a page with their work and a way to write to them when I search their name, so that I can contact them.
- The author's page answers that search, and one tap copies the contact address.

**US-40 Never pay.** As the owner, I want the bill to be USD 0.00, so that the project costs nothing to keep alive.
- The API shuts itself down before leaving any free tier. See ADR-002.

**US-41 Run it locally.** As a developer, I want to run the API and the web without an AWS account, so that I can work and test anywhere.
- Two commands start it, and test accounts are included.
