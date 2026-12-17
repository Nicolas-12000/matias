// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.SetScheme;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;

/** Series, rango de reps y esquema de un ejercicio de rutina. Reglas de AGENTS.md §5. */
public record RoutineExercisePlan(
    int sets, int repMin, int repMax, SetScheme setScheme, int backoffPercent) {

  public void validate() {
    if (sets < 1 || sets > 10) reject("sets must be between 1 and 10");
    if (repMin < 1) reject("repMin must be at least 1");
    if (repMax < repMin) reject("repMax must be greater than or equal to repMin");
    if (setScheme == SetScheme.TOP_SET_BACKOFF) {
      if (sets < 2) reject("TOP_SET_BACKOFF needs at least 2 sets");
      if (backoffPercent < 5 || backoffPercent > 30) {
        reject("backoffPercent must be between 5 and 30");
      }
    }
  }

  private static void reject(String logMessage) {
    throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, logMessage);
  }
}
