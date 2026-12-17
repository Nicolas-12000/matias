// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.DateTimeException;
import java.time.LocalTime;
import java.time.ZoneId;

/** Cuándo y si se avisa a la persona. La hora es local en su zona horaria. */
public record NotificationPreferences(LocalTime localTime, ZoneId zone, boolean enabled) {

  public static NotificationPreferences of(String localTime, String timeZone, boolean enabled) {
    try {
      return new NotificationPreferences(LocalTime.parse(localTime), ZoneId.of(timeZone), enabled);
    } catch (DateTimeException | NullPointerException ex) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "localTime must be HH:mm and timeZone a valid zone id");
    }
  }
}
