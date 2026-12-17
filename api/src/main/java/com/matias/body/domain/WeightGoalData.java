// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;

/** Peso meta en kg. */
public record WeightGoalData(BigDecimal targetKg) {

  public void validate() {
    if (targetKg == null
        || targetKg.signum() <= 0
        || targetKg.compareTo(new BigDecimal("1000")) > 0) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "targetKg must be greater than 0 and at most 1000");
    }
  }
}
