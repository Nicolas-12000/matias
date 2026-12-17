// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Peso corporal de un día, en kg. */
public record BodyWeightReading(LocalDate localDate, BigDecimal weightKg) {

  private static final BigDecimal MAX_KG = new BigDecimal("1000");

  public void validate() {
    if (localDate == null) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "localDate is required");
    }
    if (weightKg == null || weightKg.signum() <= 0 || weightKg.compareTo(MAX_KG) > 0) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "weightKg must be greater than 0 and at most 1000");
    }
  }
}
