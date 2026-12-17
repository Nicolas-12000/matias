// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.routines.api.SetScheme;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class RoutineExercisePlanTest {

  @Test
  void acceptsAValidStraightPlan() {
    assertThatCode(() -> new RoutineExercisePlan(3, 8, 12, SetScheme.STRAIGHT, 10).validate())
        .doesNotThrowAnyException();
  }

  @ParameterizedTest
  @CsvSource({
    "0,8,12,STRAIGHT,10",
    "11,8,12,STRAIGHT,10",
    "3,0,12,STRAIGHT,10",
    "3,12,8,STRAIGHT,10",
    "3,8,12,TOP_SET_BACKOFF,4",
    "3,8,12,TOP_SET_BACKOFF,31",
    "1,8,12,TOP_SET_BACKOFF,10"
  })
  void rejectsInvalidPlans(int sets, int min, int max, SetScheme scheme, int backoff) {
    assertThatThrownBy(() -> new RoutineExercisePlan(sets, min, max, scheme, backoff).validate())
        .isInstanceOfSatisfying(
            RuleViolationException.class,
            e ->
                org.assertj.core.api.Assertions.assertThat(e.code())
                    .isEqualTo(ErrorCode.VALIDATION_FAILED));
  }

  @Test
  void backoffPercentOnlyMattersForTopSetBackoff() {
    assertThatCode(() -> new RoutineExercisePlan(3, 8, 12, SetScheme.STRAIGHT, 0).validate())
        .doesNotThrowAnyException();
  }
}
