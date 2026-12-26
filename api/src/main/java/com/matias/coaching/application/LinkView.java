// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachingLink;
import java.util.Map;
import java.util.UUID;

/** Un vínculo visto por una de sus dos personas, con el nombre de la otra. */
public record LinkView(CoachingLink link, boolean asAthlete, UUID personId, String personName) {

  static LinkView of(CoachingLink link, UUID viewer, Map<UUID, String> names) {
    UUID other = link.otherThan(viewer);
    return new LinkView(link, link.isAthlete(viewer), other, names.get(other));
  }
}
