// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.DayKind;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.UUID;

public record RoutineDayData(UUID routineId, int dayOfWeek, DayKind kind, String title) {

  public void validate() {
    if (routineId == null || kind == null) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "routineId and kind are required");
    }
    if (dayOfWeek < 1 || dayOfWeek > 7) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "dayOfWeek must be between 1 and 7");
    }
    if (title != null && title.length() > 200) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "title is too long");
    }
  }
}
