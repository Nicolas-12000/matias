// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncChangeSource;
import com.matias.sync.application.SyncReadOrchestrator;
import com.matias.sync.domain.SyncCursor;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class SyncReadOrchestratorTest {

  private static SyncChangeSource source(String entity, int n, long offset) {
    return new SyncChangeSource() {
      @Override
      public List<SyncChange> changesSince(UUID o, Instant ts, UUID id, int limit) {
        return IntStream.range(0, n)
            .mapToObj(i ->
                new SyncChange(
                    entity,
                    new UUID(0, offset + i),
                    Instant.EPOCH.plusSeconds(offset + i),
                    false,
                    Map.of()))
            .limit(limit)
            .toList();
      }

      @Override
      public Map<String, Long> countsFor(UUID o) {
        return Map.of(entity, (long) n);
      }
    };
  }

  @Test
  void mergesSourcesInOrderAndCutsThePageAt500() {
    var orchestrator =
        new SyncReadOrchestrator(List.of(source("a", 300, 1000), source("b", 300, 0)));

    var page = orchestrator.pull(UUID.randomUUID(), SyncCursor.START);

    assertThat(page.changes()).hasSize(500);
    assertThat(page.hasMore()).isTrue();
    assertThat(page.changes().getFirst().entity()).isEqualTo("b");
    assertThat(page.next().id()).isEqualTo(page.changes().getLast().id());
  }

  @Test
  void statsMergeAllSources() {
    var orchestrator = new SyncReadOrchestrator(List.of(source("a", 2, 0), source("b", 3, 0)));

    assertThat(orchestrator.stats(UUID.randomUUID())).containsEntry("a", 2L).containsEntry("b", 3L);
  }
}
