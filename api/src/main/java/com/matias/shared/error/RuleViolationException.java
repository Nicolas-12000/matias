// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

/** Regla de negocio, permiso o validación de dominio incumplida. */
public final class RuleViolationException extends MatiasException {

  public RuleViolationException(ErrorCode code, String logMessage) {
    super(code, logMessage);
  }
}
