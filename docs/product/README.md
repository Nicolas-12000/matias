# Product documentation

Three kinds of document, each answering one question. A change goes in exactly one of them.

| Document | Question it answers | Changes when |
| --- | --- | --- |
| [User stories](user-stories.md) | Who needs what, and how do we know it works? | The product gains or loses a need |
| [Requirements](requirements.md) | What must the system do or respect (rules, limits, evidence)? | A rule, number or constraint changes |
| [ADRs](../adr/README.md) | Why is the system built this way, and what did we reject? | An architecture decision is made or replaced |

Rule of thumb for an ADR: it is hard to reverse, it has real alternatives, and it affects how the system is built (a dependency, a service, a pattern, a security boundary). A new rule for the training engine, a new screen or a new field is a requirement, not an ADR.

Statuses used in requirements: `v1.0`, `proposed` (owner has not chosen yet), `after v1.0`.
