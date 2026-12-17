// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.LocalDate;

/**
 * Rango de fechas de una semana de descarga o de una pausa. {@code reason} solo aplica a pausas.
 */
public record PeriodData(LocalDate startsOn, LocalDate endsOn, String reason) {

  public void validateDeload() {
    validateRange();
  }

  public void validatePause() {
    validateRange();
    if (!"TRAVEL".equals(reason) && !"ILLNESS".equals(reason) && !"OTHER".equals(reason)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "reason must be TRAVEL, ILLNESS or OTHER");
    }
  }

  private void validateRange() {
    if (startsOn == null || endsOn == null || endsOn.isBefore(startsOn)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED,
          "startsOn and endsOn are required and endsOn must not be earlier");
    }
  }
}
