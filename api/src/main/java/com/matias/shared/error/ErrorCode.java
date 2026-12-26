// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import java.net.URI;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;

/**
 * Catálogo de errores (AGENTS.md §8). El mensaje al usuario vive en el catálogo i18n del frontend.
 */
public enum ErrorCode {
  AUTH_TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, false, "Authentication token expired or invalid"),
  AUTH_FORBIDDEN(HttpStatus.FORBIDDEN, false, "Forbidden"),
  RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, false, "Resource not found"),
  ROUTINE_NOT_FOUND(HttpStatus.NOT_FOUND, false, "Routine not found"),
  CATALOG_EXERCISE_ARCHIVED(HttpStatus.CONFLICT, false, "Exercise is archived"),
  VALIDATION_FAILED(HttpStatus.UNPROCESSABLE_CONTENT, false, "Validation failed"),
  SYNC_OPERATION_REJECTED(HttpStatus.UNPROCESSABLE_CONTENT, false, "Sync operation rejected"),
  SYNC_RETRY_LATER(HttpStatus.SERVICE_UNAVAILABLE, true, "Sync conflict, retry later"),
  CLIENT_UPDATE_REQUIRED(HttpStatus.UPGRADE_REQUIRED, true, "Client update required"),
  CONSENT_REQUIRED(HttpStatus.FORBIDDEN, false, "Data policy consent required"),
  COACH_CODE_INVALID(HttpStatus.NOT_FOUND, false, "Coach code is not valid"),
  COACH_LINK_NOT_ACTIVE(HttpStatus.NOT_FOUND, false, "No active link with this person"),
  USER_ALREADY_EXISTS(HttpStatus.CONFLICT, false, "An account with this email already exists"),
  USER_NOT_FOUND(HttpStatus.NOT_FOUND, false, "Account not found"),
  USER_DISABLED(HttpStatus.FORBIDDEN, false, "Account is disabled"),
  ADMIN_SELF_ACTION_FORBIDDEN(
      HttpStatus.CONFLICT, false, "An admin cannot do this to their own account or the last admin"),
  INVITATION_NOT_RESENDABLE(HttpStatus.CONFLICT, false, "Invitation cannot be resent"),
  INVITATION_DELIVERY_FAILED(HttpStatus.SERVICE_UNAVAILABLE, true, "Invitation email not sent"),
  IDEMPOTENCY_KEY_REUSED(
      HttpStatus.UNPROCESSABLE_CONTENT, true, "Idempotency key reused with a different body"),
  TEMPORARILY_BLOCKED(HttpStatus.TOO_MANY_REQUESTS, true, "Temporarily blocked"),
  SERVICE_BUSY(HttpStatus.SERVICE_UNAVAILABLE, true, "Service busy"),
  SERVICE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, true, "Service unavailable"),
  INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, true, "Internal error");

  private final HttpStatus status;
  private final boolean retryable;
  private final String title;

  ErrorCode(HttpStatus status, boolean retryable, String title) {
    this.status = status;
    this.retryable = retryable;
    this.title = title;
  }

  public HttpStatus status() {
    return status;
  }

  public boolean retryable() {
    return retryable;
  }

  /** Título genérico en inglés. La interfaz no lo muestra: traduce el código. */
  public String title() {
    return title;
  }

  public URI type() {
    return URI.create(
        "https://matias.app/errors/" + name().toLowerCase(Locale.ROOT).replace('_', '-'));
  }

  /**
   * Código genérico para errores del framework (404, 405, 415...) que no pasan por una regla de
   * negocio.
   */
  public static ErrorCode forStatus(HttpStatusCode status) {
    if (status.value() == 404) {
      return RESOURCE_NOT_FOUND;
    }
    return status.is5xxServerError() ? INTERNAL_ERROR : VALIDATION_FAILED;
  }
}
