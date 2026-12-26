// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * Ajustes de un ejercicio por gimnasio ({@code gymId} null = "Mi gimnasio"): unidad (KG por
 * defecto) y salto de carga opcional definido por el usuario. {@code barWeight} null = la barra del
 * gimnasio.
 */
public record ExerciseSettingsData(
    UUID exerciseId, UUID gymId, String unit, BigDecimal increment, BigDecimal barWeight) {

  private static final BigDecimal MAX_BAR = new BigDecimal("50");

  public String effectiveUnit() {
    return unit == null ? "KG" : unit;
  }

  public void validate() {
    boolean unitOk = "KG".equals(effectiveUnit()) || "LB".equals(effectiveUnit());
    boolean incrementOk =
        increment == null
            || (increment.signum() > 0 && increment.compareTo(new BigDecimal("1000")) <= 0);
    boolean barOk =
        barWeight == null || (barWeight.signum() >= 0 && barWeight.compareTo(MAX_BAR) <= 0);
    if (exerciseId == null || !unitOk || !incrementOk || !barOk) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED,
          "exerciseId, a KG or LB unit, an optional increment between 0 and 1000 and an optional bar between 0 and 50 are required");
    }
  }
}
