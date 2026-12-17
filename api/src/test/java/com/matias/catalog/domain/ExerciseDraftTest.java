// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.domain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.Muscle;
import com.matias.catalog.api.MuscleRole;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.MatiasException;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class ExerciseDraftTest {

  private static ExerciseDraft draft(
      String name, List<ExerciseMuscle> muscles, BigDecimal factor, BigDecimal increment) {
    return new ExerciseDraft(
        name,
        EquipmentType.BARBELL,
        Measure.REPS,
        LoadDirection.ADDED,
        Laterality.BILATERAL,
        factor,
        increment,
        muscles);
  }

  private static final List<ExerciseMuscle> CHEST =
      List.of(new ExerciseMuscle(Muscle.CHEST, MuscleRole.PRIMARY));

  @Test
  void validDraftPasses() {
    assertThatCode(() -> draft("Press de banca", CHEST, null, null).validate())
        .doesNotThrowAnyException();
  }

  @Test
  void blankNameIsRejected() {
    assertThatThrownBy(() -> draft("  ", CHEST, null, null).validate())
        .isInstanceOf(MatiasException.class)
        .extracting(e -> ((MatiasException) e).code())
        .isEqualTo(ErrorCode.VALIDATION_FAILED);
  }

  @Test
  void needsAtLeastOnePrimaryMuscle() {
    List<ExerciseMuscle> onlySecondary =
        List.of(new ExerciseMuscle(Muscle.TRICEPS, MuscleRole.SECONDARY));
    assertThatThrownBy(() -> draft("Fondos", onlySecondary, null, null).validate())
        .isInstanceOf(MatiasException.class);
  }

  @Test
  void duplicateMusclesAreRejected() {
    List<ExerciseMuscle> twice =
        List.of(
            new ExerciseMuscle(Muscle.CHEST, MuscleRole.PRIMARY),
            new ExerciseMuscle(Muscle.CHEST, MuscleRole.SECONDARY));
    assertThatThrownBy(() -> draft("Press", twice, null, null).validate())
        .isInstanceOf(MatiasException.class);
  }

  @Test
  void nonPositiveNumbersAreRejected() {
    assertThatThrownBy(() -> draft("Press", CHEST, BigDecimal.ZERO, null).validate())
        .isInstanceOf(MatiasException.class);
    assertThatThrownBy(() -> draft("Press", CHEST, null, new BigDecimal("-2.5")).validate())
        .isInstanceOf(MatiasException.class);
  }
}
