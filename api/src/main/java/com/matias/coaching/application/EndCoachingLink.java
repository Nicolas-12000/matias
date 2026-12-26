// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Rechazar una solicitud o terminar un vínculo, desde cualquiera de los dos lados. */
@Service
public class EndCoachingLink {

  private final CoachingLinks links;

  EndCoachingLink(CoachingLinks links) {
    this.links = links;
  }

  @Transactional
  public void execute(UUID userId, UUID linkId) {
    links
        .find(linkId, userId)
        .orElseThrow(() -> new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No link to end"));
    links.revoke(linkId, userId);
  }
}
