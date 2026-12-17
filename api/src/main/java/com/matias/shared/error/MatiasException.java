// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

/**
 * Error de negocio previsto. El mensaje es para el log (inglés); el usuario ve el código traducido.
 */
public abstract sealed class MatiasException extends RuntimeException
    permits NotFoundException, RuleViolationException {

  private final ErrorCode code;

  protected MatiasException(ErrorCode code, String logMessage) {
    super(logMessage);
    this.code = code;
  }

  public ErrorCode code() {
    return code;
  }
}
