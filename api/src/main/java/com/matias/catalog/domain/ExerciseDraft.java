// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.domain;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.MuscleRole;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;

/** Datos de un ejercicio antes de guardarlo. `validate()` aplica las reglas de dominio. */
public record ExerciseDraft(
    String name,
    EquipmentType equipmentType,
    Measure measure,
    LoadDirection loadDirection,
    Laterality laterality,
    BigDecimal bodyweightFactor,
    BigDecimal defaultIncrement,
    List<ExerciseMuscle> muscles) {

  private static final BigDecimal MAX_FACTOR = new BigDecimal("2");
  private static final BigDecimal MAX_INCREMENT = new BigDecimal("1000");

  public void validate() {
    if (name == null || name.isBlank() || name.length() > 200) {
      reject("Exercise name must have 1 to 200 characters");
    }
    if (equipmentType == null || measure == null || loadDirection == null || laterality == null) {
      reject("equipmentType, measure, loadDirection and laterality are required");
    }
    if (bodyweightFactor != null
        && (bodyweightFactor.signum() <= 0 || bodyweightFactor.compareTo(MAX_FACTOR) > 0)) {
      reject("bodyweightFactor must be between 0 and 2");
    }
    if (defaultIncrement != null
        && (defaultIncrement.signum() <= 0 || defaultIncrement.compareTo(MAX_INCREMENT) > 0)) {
      reject("defaultIncrement must be between 0 and 1000");
    }
    if (muscles == null
        || muscles.stream().anyMatch(m -> m == null || m.muscle() == null || m.role() == null)) {
      reject("Every muscle needs a muscle and a role");
    }
    if (muscles.stream().noneMatch(m -> m.role() == MuscleRole.PRIMARY)) {
      reject("An exercise needs at least one primary muscle");
    }
    if (new HashSet<>(muscles.stream().map(ExerciseMuscle::muscle).toList()).size()
        != muscles.size()) {
      reject("A muscle can appear only once per exercise");
    }
  }

  private static void reject(String logMessage) {
    throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, logMessage);
  }
}
