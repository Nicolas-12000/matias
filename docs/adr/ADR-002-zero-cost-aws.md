# ADR-002: Zero-cost architecture on AWS always-free tiers

- **Status:** accepted
- **Date:** 2026-12-17
- **Author:** Nicolás Alejandro García Pasmiño

## Context

Goal: a bill of USD 0.00 every month for at least 6 months, with up to 5 registered users. AWS charges any use beyond free tiers once the account is on the Paid plan. Free-tier numbers were reviewed on 2026-12-16 and must be reviewed again before each phase.

## Decision

- Use only services with an always-free tier that fits the estimated use (about 1 % of Lambda requests, 2.5 % of Lambda compute and 10 % of DSQL DPU for 5 intensive users): Lambda, Aurora DSQL, Cognito Essentials, EventBridge Scheduler, SSM Parameter Store, SNS (owner alerts), CloudWatch within free limits, Amplify Hosting Basic for static files.
- Forbidden: VPC, NAT Gateway, public IPv4, RDS, EC2, always-on containers, Secrets Manager, customer KMS keys, Lambda Insights, Cognito Plus, multi-region DSQL, `GetMetricData`.
- Open the account directly on the Paid plan (the Free plan closes the account at 6 months and cannot use CloudFront flat-rate). Nothing is created before the budget, the burst alarm and the emergency shutdown exist.
- Safety nets, in order: well-behaved client (batching, ADR-001), request guard chain and burst block (ADR-006), optional reserved concurrency (ADR-015), burst alarm (CloudWatch alarm on `Invocations` at 2,000 per minute shuts the API down), hourly guardian that shuts the API down at 80 % of any free tier, AWS Budgets at USD 0.01 as the last net.
- "Shut down" means setting reserved concurrency of `matias-api` to 0. The app keeps working offline.
- Everything is created with Terraform and tagged `project = matias`; `infra/scripts/destroy.sh` removes it all.
- Code-level cost rules: fewer queries per request (user id cached in memory), one query per module in `pull`, response compression, no polling.
- There is **no per-user usage limit**: people are never throttled. Only machine-like bursts are cut (ADR-006).

## Alternatives considered

- Amplify as the whole backend: pauses by itself, BCU hours run out with 5 users, and it does not run our Java code.
- CloudFront in front of the API from day one: not needed for $0, only for staying online during an attack. Added later if the burst alarm fires twice in a month or the app goes public.

## Consequences

- During a large attack the API is off until the owner reactivates it (accepted risk).
- A human creating a paid resource by hand is not stopped by the guardian: all resources go through Terraform.
- Any billing line above zero is an incident with a post-mortem in `docs/audit`.
- Terraform covers the budgets, Cognito, DSQL, Lambda, the burst alarm, the guardian and the emergency shutdown (ADR-015). Hosting is not in Terraform, and nothing has been applied.
