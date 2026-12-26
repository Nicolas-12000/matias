// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.coaching.domain.ChangeCursor;
import com.matias.coaching.domain.CoachChange;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ListCoachChangesTest {

  private static final Instant NEWEST = Instant.parse("2026-12-20T10:00:00Z");

  @ParameterizedTest
  @ValueSource(ints = {0, 1, ListCoachChanges.PAGE_SIZE})
  void aSinglePageHasNoNextCursor(int saved) {
    var page = list(changes(saved));

    assertThat(page.changes()).hasSize(saved);
    assertThat(page.nextCursor()).isNull();
  }

  @Test
  void withMoreChangesTheCursorPointsToTheLastOneShown() {
    var saved = changes(ListCoachChanges.PAGE_SIZE + 1);

    var page = list(saved);

    var last = saved.get(ListCoachChanges.PAGE_SIZE - 1);
    assertThat(page.changes()).hasSize(ListCoachChanges.PAGE_SIZE).endsWith(last);
    assertThat(ChangeCursor.decode(page.nextCursor()))
        .isEqualTo(new ChangeCursor(last.changedAt(), last.id()));
  }

  private static ListCoachChanges.Page list(List<CoachChange> saved) {
    var store =
        new CoachChanges() {
          @Override
          public void saveAll(UUID athleteId, List<CoachChange> changes) {
            throw new UnsupportedOperationException();
          }

          @Override
          public List<CoachChange> page(UUID athleteId, ChangeCursor after, int limit) {
            return saved.stream().limit(limit).toList();
          }
        };
    return new ListCoachChanges(store, ids -> Map.of()).execute(UUID.randomUUID(), null);
  }

  private static List<CoachChange> changes(int count) {
    return IntStream.range(0, count)
        .mapToObj(i ->
            new CoachChange(
                UUID.randomUUID(),
                UUID.randomUUID(),
                "routine",
                UUID.randomUUID(),
                null,
                Map.of(),
                NEWEST.minusSeconds(i)))
        .toList();
  }
}
