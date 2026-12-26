// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;

/**
 * Sesión de entrenamiento. {@code routineDayId} es null en una sesión libre y {@code gymId} en "Mi
 * gimnasio". Sin {@code status}, una sesión sin fin está abierta y una con fin está completa.
 */
public record SessionData(
    UUID routineDayId,
    LocalDate localDate,
    Instant startedAt,
    Instant finishedAt,
    UUID gymId,
    String status,
    String incompleteReason) {

  private static final Set<String> STATUSES =
      Set.of("IN_PROGRESS", "COMPLETED", "INCOMPLETE", "AUTO_CLOSED", "DISCARDED");
  private static final Set<String> REASONS = Set.of("NO_TIME", "FATIGUE", "OTHER");

  public String effectiveStatus() {
    if (status != null) {
      return status;
    }
    return finishedAt == null ? "IN_PROGRESS" : "COMPLETED";
  }

  public SessionData closedAt(Instant end) {
    return new SessionData(routineDayId, localDate, startedAt, end, gymId, "AUTO_CLOSED", null);
  }

  public void validate() {
    if (localDate == null || startedAt == null) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "localDate and startedAt are required");
    }
    if (finishedAt != null && finishedAt.isBefore(startedAt)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "finishedAt is before startedAt");
    }
    if (!STATUSES.contains(effectiveStatus())) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Unknown session status");
    }
    if (effectiveStatus().equals("IN_PROGRESS") && finishedAt != null) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "An open session has no finishedAt");
    }
    if (incompleteReason != null
        && (!REASONS.contains(incompleteReason) || !effectiveStatus().equals("INCOMPLETE"))) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "incompleteReason only applies to INCOMPLETE sessions");
    }
  }
}
