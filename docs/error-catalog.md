<!-- Generated from ErrorCode by ErrorCatalogTest. Do not edit by hand. -->

# Error catalog

| Code | HTTP | Retryable | Title |
| --- | --- | --- | --- |
| `AUTH_TOKEN_EXPIRED` | 401 | no | Authentication token expired or invalid |
| `AUTH_FORBIDDEN` | 403 | no | Forbidden |
| `RESOURCE_NOT_FOUND` | 404 | no | Resource not found |
| `ROUTINE_NOT_FOUND` | 404 | no | Routine not found |
| `CATALOG_EXERCISE_ARCHIVED` | 409 | no | Exercise is archived |
| `VALIDATION_FAILED` | 422 | no | Validation failed |
| `SYNC_OPERATION_REJECTED` | 422 | no | Sync operation rejected |
| `SYNC_RETRY_LATER` | 503 | yes | Sync conflict, retry later |
| `CLIENT_UPDATE_REQUIRED` | 426 | yes | Client update required |
| `CONSENT_REQUIRED` | 403 | no | Data policy consent required |
| `COACH_CODE_INVALID` | 404 | no | Coach code is not valid |
| `COACH_LINK_NOT_ACTIVE` | 404 | no | No active link with this person |
| `USER_ALREADY_EXISTS` | 409 | no | An account with this email already exists |
| `USER_NOT_FOUND` | 404 | no | Account not found |
| `USER_DISABLED` | 403 | no | Account is disabled |
| `ADMIN_SELF_ACTION_FORBIDDEN` | 409 | no | An admin cannot do this to their own account or the last admin |
| `INVITATION_NOT_RESENDABLE` | 409 | no | Invitation cannot be resent |
| `INVITATION_DELIVERY_FAILED` | 503 | yes | Invitation email not sent |
| `IDEMPOTENCY_KEY_REUSED` | 422 | yes | Idempotency key reused with a different body |
| `TEMPORARILY_BLOCKED` | 429 | yes | Temporarily blocked |
| `SERVICE_BUSY` | 503 | yes | Service busy |
| `SERVICE_UNAVAILABLE` | 503 | yes | Service unavailable |
| `INTERNAL_ERROR` | 500 | yes | Internal error |

The Spanish message for each code lives in `frontend/packages/i18n/src/es.ts`.
