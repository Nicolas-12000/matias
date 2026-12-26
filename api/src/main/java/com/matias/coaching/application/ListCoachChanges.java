// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.ChangeCursor;
import com.matias.coaching.domain.CoachChange;
import com.matias.identity.api.AccountNames;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Qué cambió cada entrenador. Solo lo pide el entrenado, para su propia rutina. */
@Service
public class ListCoachChanges {

  static final int PAGE_SIZE = 50;

  public record Page(List<CoachChange> changes, Map<UUID, String> coachNames, String nextCursor) {}

  private final CoachChanges changes;
  private final AccountNames names;

  ListCoachChanges(CoachChanges changes, AccountNames names) {
    this.changes = changes;
    this.names = names;
  }

  @Transactional(readOnly = true)
  public Page execute(UUID athleteId, String cursor) {
    // Se pide uno de más para saber si hay otra página sin hacer un count.
    List<CoachChange> rows = changes.page(athleteId, ChangeCursor.decode(cursor), PAGE_SIZE + 1);
    boolean more = rows.size() > PAGE_SIZE;
    List<CoachChange> items = more ? rows.subList(0, PAGE_SIZE) : rows;
    String nextCursor = null;
    if (more) {
      CoachChange last = items.getLast();
      nextCursor = new ChangeCursor(last.changedAt(), last.id()).encode();
    }
    return new Page(items, names.of(items.stream().map(CoachChange::coachId).toList()), nextCursor);
  }
}
