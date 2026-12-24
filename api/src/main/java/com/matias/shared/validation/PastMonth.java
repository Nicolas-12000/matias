// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.validation;

import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneOffset;

/** Mes y año ({@code YYYY-MM}) que ya llegó: desde cuándo se entrena o se sigue una rutina. */
public final class PastMonth {

  private static final int FIRST_YEAR = 1940;

  private PastMonth() {}

  public static boolean isValid(String value) {
    try {
      YearMonth month = YearMonth.parse(value);
      // Un día de margen: en otra zona horaria el mes ya pudo empezar.
      return month.getYear() >= FIRST_YEAR
          && !month.isAfter(YearMonth.from(LocalDate.now(ZoneOffset.UTC).plusDays(1)));
    } catch (DateTimeException ex) {
      return false;
    }
  }
}
