// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;

/** Gimnasio de la persona (AGENTS.md §5). El predeterminado se llama "Mi gimnasio". */
public record GymData(String name, String unit, Boolean isDefault) {

  public boolean defaultGym() {
    return Boolean.TRUE.equals(isDefault);
  }

  private static final int MAX_NAME = 60;

  public void validate() {
    if (name == null || name.isBlank() || name.length() > MAX_NAME) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "name must have between 1 and 60 characters");
    }
    if (!"KG".equals(unit) && !"LB".equals(unit)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "unit must be KG or LB");
    }
  }
}
