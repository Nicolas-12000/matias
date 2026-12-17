// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.util.UUID;

/** Salto de carga que define el usuario para un ejercicio. */
public record ExerciseSettingsData(UUID exerciseId, BigDecimal increment) {

  public void validate() {
    if (exerciseId == null
        || increment == null
        || increment.signum() <= 0
        || increment.compareTo(new BigDecimal("1000")) > 0) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED,
          "exerciseId and an increment between 0 and 1000 are required");
    }
  }
}
