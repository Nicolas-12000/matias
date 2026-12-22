// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachingLink;
import com.matias.coaching.domain.LinkStatus;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.error.RuleViolationException;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** El entrenado autoriza al entrenador a ver sus datos (Ley 1581): quedan la fecha y el texto. */
@Service
public class AcceptCoachingLink {

  private final CoachingLinks links;
  private final String currentVersion;

  AcceptCoachingLink(
      CoachingLinks links,
      @Value("${matias.coaching.authorization-version}") String currentVersion) {
    this.links = links;
    this.currentVersion = currentVersion;
  }

  @Transactional
  public void execute(UUID athleteId, UUID linkId, String authorizationVersion) {
    if (!currentVersion.equals(authorizationVersion)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "Unknown authorization text version");
    }
    CoachingLink link =
        links
            .find(linkId, athleteId)
            .filter(l -> l.isAthlete(athleteId) && l.status() != LinkStatus.REVOKED)
            .orElseThrow(
                () -> new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No link to accept"));
    if (link.status() == LinkStatus.PENDING) {
      links.activate(linkId, athleteId, authorizationVersion);
    }
  }
}
