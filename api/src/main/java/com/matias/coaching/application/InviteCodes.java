// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.InviteCode;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/** Puerto de los códigos y de los intentos fallidos. */
public interface InviteCodes {

  /** Un código por persona: el nuevo reemplaza al anterior. Devuelve cuándo vence. */
  Instant save(UUID athleteId, InviteCode code);

  /** Gasta un código vigente que no sea de quien lo canjea y dice de quién era. */
  Optional<UUID> consume(InviteCode code, UUID coachId);

  int failuresInLastHour(UUID userId);

  void recordFailure(UUID userId);
}
