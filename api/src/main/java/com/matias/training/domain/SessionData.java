// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Sesión de entrenamiento. {@code routineDayId} es null en una sesión libre. */
public record SessionData(
    UUID routineDayId, LocalDate localDate, Instant startedAt, Instant finishedAt) {

  public void validate() {
    if (localDate == null || startedAt == null) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "localDate and startedAt are required");
    }
    if (finishedAt != null && finishedAt.isBefore(startedAt)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "finishedAt is before startedAt");
    }
  }
}
