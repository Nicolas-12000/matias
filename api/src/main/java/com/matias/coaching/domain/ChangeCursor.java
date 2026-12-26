// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

/** Cursor opaco de la lista de cambios: (changedAt, id) del último de la página. */
public record ChangeCursor(Instant changedAt, UUID id) {

  /** Más nuevo que cualquier cambio: la primera página. */
  public static final ChangeCursor START =
      new ChangeCursor(Instant.parse("9999-01-01T00:00:00Z"), new UUID(-1, -1));

  public String encode() {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString((changedAt + "|" + id).getBytes(StandardCharsets.UTF_8));
  }

  public static ChangeCursor decode(String cursor) {
    if (cursor == null) {
      return START;
    }
    try {
      String raw = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8);
      int bar = raw.indexOf('|');
      return new ChangeCursor(
          Instant.parse(raw.substring(0, bar)), UUID.fromString(raw.substring(bar + 1)));
    } catch (RuntimeException ex) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Malformed cursor");
    }
  }
}
