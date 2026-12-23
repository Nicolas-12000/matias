// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Set;
import java.util.stream.Stream;

/**
 * Lo que la persona cuenta de sí (REQ-SETTINGS). Todo es opcional salvo {@code warmups}; los ritmos
 * van en kg por semana.
 */
public record ProfileSettingsData(
    String sex,
    String level,
    String trainingSince,
    String warmups,
    BigDecimal cutKg,
    BigDecimal maintainKg,
    BigDecimal bulkFromKg,
    BigDecimal bulkToKg) {

  private static final Set<String> SEXES = Set.of("MALE", "FEMALE");
  private static final Set<String> LEVELS = Set.of("BEGINNER", "INTERMEDIATE", "ADVANCED");
  private static final Set<String> WARMUPS = Set.of("ALWAYS", "FIRST", "NEVER");
  private static final BigDecimal MAX_WEEKLY_KG = new BigDecimal("5");
  private static final int FIRST_YEAR = 1940;

  public void validate() {
    require(sex == null || SEXES.contains(sex), "sex must be MALE, FEMALE or null");
    require(level == null || LEVELS.contains(level), "level is not valid");
    require(warmups != null && WARMUPS.contains(warmups), "warmups is not valid");
    require(trainingSince == null || isPastMonth(trainingSince), "trainingSince must be YYYY-MM");
    require(
        Stream.of(cutKg, maintainKg, bulkFromKg, bulkToKg)
            .allMatch(kg -> kg == null || kg.signum() > 0 && kg.compareTo(MAX_WEEKLY_KG) <= 0),
        "weekly kg must be greater than 0 and at most 5");
    require((bulkFromKg == null) == (bulkToKg == null), "bulk needs both ends");
    require(bulkFromKg == null || bulkFromKg.compareTo(bulkToKg) <= 0, "bulk range is reversed");
  }

  private static boolean isPastMonth(String value) {
    try {
      YearMonth month = YearMonth.parse(value);
      // Un día de margen: en otra zona horaria el mes ya pudo empezar.
      return month.getYear() >= FIRST_YEAR
          && !month.isAfter(YearMonth.from(LocalDate.now(ZoneOffset.UTC).plusDays(1)));
    } catch (DateTimeException ex) {
      return false;
    }
  }

  private static void require(boolean valid, String message) {
    if (!valid) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, message);
    }
  }
}
