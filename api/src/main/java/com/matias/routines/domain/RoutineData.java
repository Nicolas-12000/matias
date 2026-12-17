// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.Visibility;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;

/** Rutina propia. {@code copiedFromId} no lo fija el cliente: solo lo escribe la copia. */
public record RoutineData(String name, Visibility visibility, boolean isActive) {

  public void validate() {
    if (name == null || name.isBlank() || name.length() > 200) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "name must have 1 to 200 characters");
    }
    if (visibility == null) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "visibility is required");
    }
  }
}
