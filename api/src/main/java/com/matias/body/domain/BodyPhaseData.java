// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.LocalDate;

/** Fase corporal: CUT, MAINTAIN o BULK, con fecha de inicio y fin opcional. */
public record BodyPhaseData(String phase, LocalDate startedOn, LocalDate endedOn) {

  public void validate() {
    if (!"CUT".equals(phase) && !"MAINTAIN".equals(phase) && !"BULK".equals(phase)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "phase must be CUT, MAINTAIN or BULK");
    }
    if (startedOn == null || (endedOn != null && endedOn.isBefore(startedOn))) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "startedOn is required and endedOn must not be earlier");
    }
  }
}
