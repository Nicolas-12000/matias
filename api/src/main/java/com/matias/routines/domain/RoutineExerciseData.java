// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.SetScheme;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.UUID;

/** Ejercicio de un día de rutina, como llega por sync. */
public record RoutineExerciseData(
    UUID routineDayId,
    UUID exerciseId,
    int position,
    int sets,
    int repMin,
    int repMax,
    SetScheme setScheme,
    Integer backoffPercent,
    boolean warmupEnabled,
    Integer warmupSets,
    String note,
    Integer restSeconds) {

  public static final int DEFAULT_BACKOFF_PERCENT = 10;
  private static final int MAX_REST_SECONDS = 600;

  public RoutineExercisePlan plan() {
    return new RoutineExercisePlan(
        sets,
        repMin,
        repMax,
        setScheme,
        backoffPercent == null ? DEFAULT_BACKOFF_PERCENT : backoffPercent);
  }

  public void validate() {
    if (routineDayId == null || exerciseId == null || setScheme == null) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "routineDayId, exerciseId and setScheme are required");
    }
    if (position < 0 || position > 200) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "position is out of range");
    }
    if (warmupSets != null && (warmupSets < 0 || warmupSets > 4)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "warmupSets is out of range");
    }
    if (note != null && note.length() > 200) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "note is too long");
    }
    if (restSeconds != null && (restSeconds < 0 || restSeconds > MAX_REST_SECONDS)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "restSeconds is out of range");
    }
    plan().validate();
  }
}
