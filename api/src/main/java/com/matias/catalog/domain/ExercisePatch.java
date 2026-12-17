// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.domain;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import java.math.BigDecimal;
import java.util.List;

/** Cambios parciales: un campo nulo significa "sin cambio". */
public record ExercisePatch(
    String name,
    EquipmentType equipmentType,
    Measure measure,
    LoadDirection loadDirection,
    Laterality laterality,
    BigDecimal bodyweightFactor,
    BigDecimal defaultIncrement,
    List<ExerciseMuscle> muscles) {

  public ExerciseDraft applyTo(ExerciseDraft current) {
    return new ExerciseDraft(
        name != null ? name : current.name(),
        equipmentType != null ? equipmentType : current.equipmentType(),
        measure != null ? measure : current.measure(),
        loadDirection != null ? loadDirection : current.loadDirection(),
        laterality != null ? laterality : current.laterality(),
        bodyweightFactor != null ? bodyweightFactor : current.bodyweightFactor(),
        defaultIncrement != null ? defaultIncrement : current.defaultIncrement(),
        muscles != null ? muscles : current.muscles());
  }
}
