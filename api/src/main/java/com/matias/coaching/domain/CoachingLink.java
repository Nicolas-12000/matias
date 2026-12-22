// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.domain;

import java.time.Instant;
import java.util.UUID;

/** Vínculo entre dos cuentas (ADR-012). Una persona puede tener varios, en los dos papeles. */
public record CoachingLink(
    UUID id,
    UUID athleteId,
    UUID coachId,
    LinkStatus status,
    Instant createdAt,
    Instant acceptedAt) {

  public boolean isAthlete(UUID userId) {
    return athleteId.equals(userId);
  }

  /** La otra persona del vínculo. */
  public UUID otherThan(UUID userId) {
    return isAthlete(userId) ? coachId : athleteId;
  }
}
