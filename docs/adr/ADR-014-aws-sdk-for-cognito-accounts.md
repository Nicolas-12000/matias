# ADR-014: AWS SDK for Java, only to manage accounts in Cognito

- **Status:** proposed (the code exists and is off by default; needs the owner's approval)
- **Date:** 2026-12-23
- **Author:** Nicolás Alejandro García Pasmiño

## Context

ADR-006 decided that an admin invites people and that the API calls Cognito's administration operations. Until now the only adapter was an in-memory one that sends nothing, so no invitation email could arrive. Those operations need every request signed with AWS Signature Version 4, unlike the public ones the web uses (ADR-006, ADR-013).

## Decision

- Add `software.amazon.awssdk:cognitoidentityprovider` and `url-connection-client`, with versions from the SDK's BOM. The Netty and Apache HTTP clients are excluded: the JDK's own is enough for a few calls a month. It adds about 8.5 MB to the JAR.
- One class uses it, `CognitoIdentityProviderAdmin`, behind the existing `IdentityProviderAdmin` port. ArchUnit already keeps the SDK out of `domain` and `application`, and the Cognito client out of every other module.
- `MATIAS_COGNITO_USER_POOL_ID` turns it on; the region is read from that id. Without it, accounts are the in-memory test ones. With an `https` issuer and no pool the API does not start, so invitations are never lost in silence.
- Credentials come from the environment (the Lambda role), limited to the eleven operations listed in `infra/terraform/aws/cognito.tf`. No keys in the repository or in configuration.
- Cognito's own error texts are not logged, because they can include the email. Only the error type is.
- Cognito sends the emails with its default sender; the Spanish templates live in Terraform, because Cognito renders them.

## Alternatives considered

- **Signing the requests by hand with the JDK**, as ADR-008 does for Web Push: no dependency, but it means owning signature, credential refresh and retry code that AWS already maintains.
- **Inviting from the AWS console**: no code, but the admin screen would show accounts that do not exist and the audit log would miss them.

## Consequences

- Cold start with the SDK is not measured yet; it has to be measured with SnapStart before publishing the number.
- The adapter is tested against a fake HTTP server, not against Cognito. The first real invitation is the end-to-end test.
- Another provider gets its own adapter of the same port.
