# ADR-016: A quiet notification when the rest ends, also with the app in the background

- **Status:** proposed
- **Date:** 2026-12-26
- **Author:** Nicolás Alejandro García Pasmiño

## Context

People leave the app between sets, for a chat or for music, and want to know when the rest is over. A web app cannot wake itself: the phone may pause it as soon as it is in the background, and the browser API that scheduled notifications on the device ([Notification Triggers](https://developer.chrome.com/docs/web-platform/notification-triggers)) was tried by Chrome and never launched. The local notice of REQ-REST-5 works on a computer, sometimes on Android and never on an iPhone. Android can [freeze the browser about 10 seconds after it is left](https://source.android.com/docs/core/perf/cached-apps-freezer), and then neither the page nor its service worker runs, so some notices arrive and others do not. Only a push from a server reaches a paused app, and a rest of 90 seconds needs it on time to the second.

## Decision

It is a notification, not an alarm: one per rest, with the normal sound or vibration the person set on the phone. It never repeats, never insists and never takes over the screen, and it can be turned off.

The rest is to be confirmed by the owner. The proposal:

- When the person leaves the app with a rest running, and only then, the web asks the API for one notification at the end of the rest. Coming back or skipping cancels it. One pending per person, 10 minutes ahead at most.
- The API starts an AWS Step Functions Standard execution: wait until that time, then invoke `matias-jobs`, which sends the push. Nothing runs, and no memory is paid, while it waits.
- The push carries no payload, as in ADR-008. The service worker finds the finished rest in its local data and writes the text. It is sent with `Urgency: high` and a short `TTL`, so the phone delivers it on time and drops it if it is late.
- Without signal, without an account or with the daily notice off there is no push, and the local notice of REQ-REST-5 stays.
- The guardian counts the state transitions and stops accepting them at 80 % of the free tier. The app keeps its countdown.

**Cost.** AWS gives [4,000 state transitions a month](https://aws.amazon.com/step-functions/pricing/) free. Two people with about 210 rests a week, at an estimated 3 transitions each, would use about 2,800 if they left the app in every rest. That fits two people, not five.

## Alternatives considered

- **EventBridge Scheduler**, already in use: its [precision is 60 seconds](https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html), too coarse for a rest of 90.
- **SQS with a delay**: precise, but Lambda [polls the queue all day](https://docs.aws.amazon.com/lambda/latest/dg/with-sqs.html) and each poll counts as a request. By our estimate that is about 650,000 a month without a single rest.
- **A Lambda that sleeps until the time**: no new service, but it pays memory while it waits (about 110,000 GB-s a month by the same estimate, over a quarter of the free tier) and holds one of the 10 executions the account allows.
- **Silent audio to keep the page alive**: fights with the person's music and drains the battery.
- **A native app**: the only way to be exact without signal. Another product to build, and Apple charges a yearly fee.

## Consequences

- A new service in Terraform, in the deploy role and in the guardian, and a new endpoint in the contract.
- Delivery depends on the phone: battery saving or a bad signal can delay or lose it.
- The API learns when a rest ends, nothing about the exercise.
- Before building it, test on a real Android phone and an iPhone that the push arrives within a few seconds.
