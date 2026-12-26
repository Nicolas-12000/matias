// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** El único lugar que decide si alguien entra a los datos de otra persona (ADR-012). */
@Component
class CoachAccess {

  private final CoachingLinks links;

  CoachAccess(CoachingLinks links) {
    this.links = links;
  }

  /** Misma respuesta si nunca hubo vínculo, está pendiente, terminó o la persona no existe. */
  void require(UUID coachId, UUID athleteId) {
    if (!links.isActive(athleteId, coachId)) {
      throw new NotFoundException(
          ErrorCode.COACH_LINK_NOT_ACTIVE, "No active link with athlete " + athleteId);
    }
  }
}
