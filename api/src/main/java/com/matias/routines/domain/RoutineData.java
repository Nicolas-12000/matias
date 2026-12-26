// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.Visibility;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.shared.validation.PastMonth;

/**
 * Rutina propia. {@code copiedFromId} no lo fija el cliente: solo lo escribe la copia. {@code
 * startedOn} es el mes ({@code YYYY-MM}) desde el que se sigue, o null.
 */
public record RoutineData(String name, Visibility visibility, boolean isActive, String startedOn) {

  public void validate() {
    if (name == null || name.isBlank() || name.length() > 200) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "name must have 1 to 200 characters");
    }
    if (visibility == null) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "visibility is required");
    }
    if (startedOn != null && !PastMonth.isValid(startedOn)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "startedOn must be YYYY-MM");
    }
  }
}
