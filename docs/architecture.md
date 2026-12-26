# Architecture

How M.A.T.I.A.S. is put together, from the outside in. The first three sections are the first three levels of the [C4 model](https://c4model.com/); the fourth is the code itself. The rest follows what moves: a suggestion, a workout, a set, a row and a request. Each decision links to the ADR that explains why and what was rejected.

[Context](#1-context-who-uses-it-and-what-it-talks-to) · [Containers](#2-containers-what-runs-where) · [Components](#3-components-inside-the-api) · [Suggestions](#how-a-suggestion-is-chosen) · [Workout states](#the-life-of-a-workout) · [Sync](#how-a-set-travels) · [Data model](#data-model) · [Requests](#what-a-request-goes-through)

The AWS part is written (code and Terraform) but **has not been deployed yet**: today everything runs locally with `docker compose` ([runbook](runbook.md)).

## 1. Context: who uses it and what it talks to

```mermaid
flowchart TB
  visitor["<b>Visitor</b><br/>Trains without an account"]
  lifter["<b>Lifter</b><br/>Logs workouts, syncs devices"]
  coach["<b>Coach</b><br/>Reads and edits the routine<br/>of whoever authorised them"]
  admin["<b>Admin</b><br/>Accounts, catalog, public routines"]
  matias(["<b>M.A.T.I.A.S.</b><br/>Strength training log that works offline"])
  cognito["<b>Amazon Cognito</b><br/>Sign-in, passwords, invitation emails"]
  push["<b>Browser push services</b><br/>Deliver the daily reminder"]

  visitor --> matias
  lifter --> matias
  coach --> matias
  admin --> matias
  matias -->|OIDC, HTTPS| cognito
  matias -->|Web Push, VAPID| push
```

A visitor's data never leaves the browser. A coach is not a role but a revocable link between two accounts ([ADR-012](adr/ADR-012-coach-relationship.md)). An admin never sees anyone's training or body weight.

## 2. Containers: what runs where

```mermaid
flowchart LR
  subgraph phone["Phone or computer"]
    pwa["<b>Web app (PWA)</b><br/>Next.js static export"]
    engine["<b>Training engine</b><br/>Pure TypeScript"]
    idb[("<b>IndexedDB</b><br/>Data and outbox")]
    sw["<b>Service worker</b><br/>Offline files, reminders"]
  end
  subgraph aws["AWS, inside the always-free tiers"]
    hosting["<b>Amplify Hosting</b><br/>Static files only"]
    api["<b>matias-api</b><br/>Lambda, Java, SnapStart"]
    jobs["<b>matias-jobs</b><br/>Lambda, same JAR, no public address"]
    dsql[("<b>Aurora DSQL</b><br/>PostgreSQL-compatible")]
    cognito["<b>Cognito</b><br/>User pool"]
    scheduler["<b>EventBridge Scheduler</b><br/>Hourly and daily"]
    alarm["<b>Burst alarm and budget</b><br/>SNS"]
  end

  hosting -->|files| pwa
  pwa --> engine
  pwa <--> idb
  sw --> pwa
  pwa -->|"/v1, HTTPS + JWT"| api
  pwa -->|sign-in| cognito
  api --> dsql
  api -->|manage accounts| cognito
  scheduler --> jobs
  alarm -->|turn the API off| jobs
  jobs --> dsql
  jobs -->|reserved concurrency 0 = off| api
```

| Decision | Why |
| --- | --- |
| The engine runs on the device | A suggestion cannot wait for the network ([ADR-001](adr/ADR-001-offline-first.md)) |
| Static web, no server rendering | Nothing to pay for or to attack ([ADR-007](adr/ADR-007-frontend-static-pwa.md)) |
| One JAR, two functions | One build to test and deploy ([ADR-003](adr/ADR-003-java-spring-lambda.md), [ADR-015](adr/ADR-015-aws-runtime.md)) |
| Aurora DSQL | Always-free relational database, reached with IAM instead of a password ([ADR-004](adr/ADR-004-aurora-dsql-postgres-sql.md)) |
| Everything turns off before it costs | [ADR-002](adr/ADR-002-zero-cost-aws.md) |

Locally the same JAR is a normal HTTP server, PostgreSQL replaces DSQL and a mock OIDC issuer replaces Cognito.

## 3. Components: inside the API

A modular monolith: one package per business area under `api/src/main/java/com/matias`. An arrow means "uses the `api` package of"; nothing else of a module is visible, and `ArchitectureTest` breaks the build if someone tries. Every module also uses `shared` (errors, security filters, idempotency, AWS adapters), left out of the drawing.

```mermaid
flowchart TB
  coaching["<b>coaching</b><br/>Links, codes, audited edits"]
  training["<b>training</b><br/>Sessions, sets, gyms"]
  routines["<b>routines</b><br/>Weekly plan, community"]
  notifications["<b>notifications</b><br/>Daily reminder"]
  body["<b>body</b><br/>Weight, goal, phase, settings"]
  catalog["<b>catalog</b><br/>Global and own exercises"]
  sync["<b>sync</b><br/>Push, pull, stats"]
  identity["<b>identity</b><br/>Accounts, roles, consent"]

  coaching --> routines
  coaching --> sync
  coaching --> identity
  training --> catalog
  training --> sync
  routines --> catalog
  routines --> identity
  routines --> sync
  notifications --> routines
  notifications --> identity
  notifications --> sync
  body --> sync
  catalog --> sync
  catalog --> identity
  sync --> identity
```

`sync` does not know the entities: each module registers a `SyncOperationHandler` for its own, so a new kind of data is a new handler and not a new endpoint. Inside a module the layers are `api`, `domain`, `application` and `infrastructure`, and dependencies point to the domain.

On the web side, `frontend/packages` separates what has no screen:

| Package | What it holds |
| --- | --- |
| `engine` | Progression, warm-ups, stalls, fatigue, records. No I/O and no clock: "today" is a parameter |
| `local-db` | IndexedDB tables, the outbox and the sync protocol |
| `api-client` | Types generated from `contracts/openapi.yaml` ([ADR-005](adr/ADR-005-contract-first-and-errors.md)) |
| `i18n` | Every text a person reads, and the message of each error code |
| `design-tokens` | Colours, type, spacing and motion |

## How a suggestion is chosen

The engine looks only at sessions of the same exercise, set scheme and rep range. The first question answered "yes" decides. The exact numbers are in [REQ-ENG](product/requirements.md#engine-progression-rules-req-eng).

```mermaid
flowchart TB
  start([Next workout of an exercise]) --> history{"Any history<br/>in this context?"}
  history -->|no| first["Estimate from another range or gym,<br/>or ask for a first weight and calibrate"]
  history -->|yes| rest{"14 days or more<br/>without doing it?"}
  rest -->|yes| back["Come back lighter"]
  rest -->|no| deload{"Deload week?"}
  deload -->|yes| half["Same weight, half the sets"]
  deload -->|no| failed{"Last jump failed twice,<br/>or getting worse?"}
  failed -->|yes| offer["Keep the weight and offer<br/>to go down, with one tap"]
  failed -->|no| top{"Top of the range<br/>in every set?"}
  top -->|yes| jump{"Can the next weight be done<br/>inside the range?"}
  jump -->|yes| up["All sets go up"]
  jump -->|no| staged["One set goes up<br/>each session"]
  top -->|no| stall{"Weeks without<br/>improving?"}
  stall -->|yes| levels["Hold, then offer a reset,<br/>then another range or variation"]
  stall -->|no| rep["Same weight,<br/>one more repetition"]
```

Body-weight and timed exercises add repetitions or seconds first, and then suggest adding load.

## The life of a workout

```mermaid
stateDiagram-v2
  [*] --> IN_PROGRESS: first set
  IN_PROGRESS --> COMPLETED: finished with every set
  IN_PROGRESS --> INCOMPLETE: finished with sets missing
  IN_PROGRESS --> AUTO_CLOSED: 2 h without a new set
  IN_PROGRESS --> DISCARDED: closed without working sets
  INCOMPLETE --> IN_PROGRESS: reopened within 72 h
  AUTO_CLOSED --> IN_PROGRESS: reopened within 72 h
  COMPLETED --> [*]
  DISCARDED --> [*]
```

The device applies the time limits when the app opens, so no server job is needed ([REQ-SESSION](product/requirements.md#workout-session-states-req-session)).

## How a set travels

```mermaid
sequenceDiagram
  actor P as Person
  participant W as Web app
  participant D as IndexedDB
  participant A as API
  participant B as Database

  P->>W: Taps ✓ on a set
  W->>D: Saves the set and an operation with its own opId
  W-->>P: Saved, with or without signal
  Note over W,A: Later, when there is a connection
  W->>A: POST /v1/sync/push (up to 100 operations)
  A->>B: One transaction, skips every opId already applied
  A-->>W: Result of each operation
  W->>D: Removes the confirmed ones from the outbox
  W->>A: GET /v1/sync/pull?cursor=…
  A-->>W: Only what changed since the last time
```

If the answer gets lost, the app sends the same `opId` again and the API returns the stored result, so a retry never duplicates a set. When two devices edit the same row, the latest change wins ([ADR-001](adr/ADR-001-offline-first.md)).

## Data model

The main tables, with the module as prefix. A solid line is a foreign key inside a module. A dotted line is only an ID: modules never share foreign keys, so any of them could move out ([ADR-003](adr/ADR-003-java-spring-lambda.md)).

```mermaid
erDiagram
  identity_users ||..o{ routines : owns
  identity_users ||..o{ training_sessions : owns
  identity_users ||..o{ training_gyms : owns
  identity_users ||..o{ body_entries : owns
  identity_users ||..o{ body_phases : owns
  identity_users ||..o{ coaching_links : "athlete or coach"
  routines ||--o{ routines_days : has
  routines_days ||--o{ routines_exercises : plans
  catalog_exercises ||--|{ catalog_exercise_muscles : works
  catalog_exercises ||..o{ routines_exercises : "is planned in"
  catalog_exercises ||..o{ training_set_entries : "is logged in"
  routines_days |o..o{ training_sessions : "is trained in"
  training_sessions ||--o{ training_set_entries : has
  training_gyms |o..o{ training_sessions : "hosts"
  training_gyms ||..o{ training_equipment_profiles : has
  training_equipment_profiles ||--o{ training_equipment_profile_values : "plates, bars, rack"

  identity_users {
    uuid id PK
    text auth_subject UK
    text display_name
    text consent_version
  }
  routines {
    uuid id PK
    uuid owner_id
    text visibility
    boolean is_active
  }
  routines_exercises {
    uuid id PK
    uuid exercise_id
    smallint sets
    smallint rep_min
    smallint rep_max
    text set_scheme
  }
  catalog_exercises {
    uuid id PK
    uuid owner_id "null when global"
    text scope
    text equipment_type
  }
  training_sessions {
    uuid id PK
    uuid owner_id
    date local_date
    text status
  }
  training_set_entries {
    uuid id PK
    uuid session_id FK
    uuid exercise_id
    numeric weight
    text unit
    smallint reps
    boolean is_warmup
  }
  coaching_links {
    uuid id PK
    uuid athlete_id
    uuid coach_id
    text status
  }
```

- Every row that syncs also has `client_updated_at` (the latest change wins), `updated_at` (where the next pull continues) and `deleted_at` (a deletion other devices must learn about).
- IDs are UUIDv7 created on the device, so a row exists before the server knows about it.
- Left out of the drawing: settings, pauses, deload weeks, reminders, the coach change list and the tables that make sync idempotent. The migrations in `api/src/main/resources/db/migration` have everything.

## What a request goes through

```mermaid
flowchart LR
  r([Request]) --> f1["Shape<br/>405, 413, 415"] --> f2["Blocked or<br/>disabled<br/>429, 403"] --> f3["Too busy<br/>503"] --> f4["Token<br/>401"] --> f5["Validation<br/>422"] --> u["Use case<br/>and database"]
```

The cheapest check goes first, so an abusive request leaves before touching the database. The owner of a row always comes from the token, and something private of someone else answers 404, never 403 ([ADR-006](adr/ADR-006-security-model.md)). Each error has a technical side in the logs and a friendly one on screen, joined by a support code ([catalog](error-catalog.md)).
