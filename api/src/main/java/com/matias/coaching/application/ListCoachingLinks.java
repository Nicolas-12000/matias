// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachingLink;
import com.matias.identity.api.AccountNames;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListCoachingLinks {

  private final CoachingLinks links;
  private final AccountNames names;

  ListCoachingLinks(CoachingLinks links, AccountNames names) {
    this.links = links;
    this.names = names;
  }

  @Transactional(readOnly = true)
  public List<LinkView> execute(UUID userId) {
    List<CoachingLink> open = links.openOf(userId);
    Map<UUID, String> found = names.of(open.stream().map(l -> l.otherThan(userId)).toList());
    return open.stream().map(l -> LinkView.of(l, userId, found)).toList();
  }
}
