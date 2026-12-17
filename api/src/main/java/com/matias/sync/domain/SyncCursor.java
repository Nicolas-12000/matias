// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

/** Cursor opaco del pull: (updatedAt, id) del último cambio entregado. */
public record SyncCursor(Instant updatedAt, UUID id) {

  /** Punto de partida: el cliente nuevo pide todo. */
  public static final SyncCursor START = new SyncCursor(Instant.EPOCH, new UUID(0, 0));

  public String encode() {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString((updatedAt + "|" + id).getBytes(StandardCharsets.UTF_8));
  }

  public static SyncCursor decode(String cursor) {
    if (cursor == null || cursor.isEmpty()) {
      return START;
    }
    try {
      String raw = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8);
      int bar = raw.indexOf('|');
      return new SyncCursor(
          Instant.parse(raw.substring(0, bar)), UUID.fromString(raw.substring(bar + 1)));
    } catch (RuntimeException ex) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Malformed cursor");
    }
  }
}
