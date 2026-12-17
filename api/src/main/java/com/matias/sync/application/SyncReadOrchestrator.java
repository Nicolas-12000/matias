// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.application;

import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncChangeSource;
import com.matias.sync.domain.SyncCursor;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.springframework.stereotype.Service;

/**
 * Pull y stats: lecturas independientes, una por módulo, en paralelo con hilos virtuales (AGENTS.md
 * §4). No escribe nada, así que no hay conflictos de concurrencia en DSQL.
 */
@Service
public class SyncReadOrchestrator {

  /** Tamaño máximo de página del pull (AGENTS.md §7). */
  public static final int PAGE_SIZE = 500;

  public record Page(List<SyncChange> changes, SyncCursor next, boolean hasMore) {}

  private static final Comparator<SyncChange> ORDER =
      Comparator.comparing(SyncChange::updatedAt).thenComparing(SyncChange::id);

  private final List<SyncChangeSource> sources;

  private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

  public SyncReadOrchestrator(List<SyncChangeSource> sources) {
    this.sources = sources;
  }

  public Page pull(UUID ownerId, SyncCursor cursor) {
    // Se pide una fila de más para saber si queda otra página sin una consulta extra.
    List<SyncChange> merged =
        inParallel(s -> s.changesSince(ownerId, cursor.updatedAt(), cursor.id(), PAGE_SIZE + 1))
            .stream()
            .flatMap(List::stream)
            .sorted(ORDER)
            .toList();
    boolean hasMore = merged.size() > PAGE_SIZE;
    List<SyncChange> page = hasMore ? merged.subList(0, PAGE_SIZE) : merged;
    SyncCursor next =
        page.isEmpty() ? cursor : new SyncCursor(page.getLast().updatedAt(), page.getLast().id());
    return new Page(page, next, hasMore);
  }

  public Map<String, Long> stats(UUID ownerId) {
    Map<String, Long> total = new TreeMap<>();
    inParallel(s -> s.countsFor(ownerId)).forEach(total::putAll);
    return total;
  }

  private <T> List<T> inParallel(java.util.function.Function<SyncChangeSource, T> read) {
    List<CompletableFuture<T>> futures =
        sources.stream()
            .map(s -> CompletableFuture.supplyAsync(() -> read.apply(s), executor))
            .toList();
    try {
      return futures.stream().map(CompletableFuture::join).toList();
    } catch (CompletionException ex) {
      if (ex.getCause() instanceof RuntimeException cause) {
        throw cause;
      }
      throw ex;
    }
  }
}
