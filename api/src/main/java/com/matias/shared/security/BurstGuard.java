// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Expulsión temporal por ráfaga de máquina (AGENTS.md §10.3). Un humano nunca manda peticiones
 * seguidas: el sync agrupa y los botones se bloquean. No limita el uso de nadie: solo corta lo que
 * parece un programa. Todo vence solo; la lista se comparte entre instancias por {@link
 * BlockStore}.
 */
public final class BurstGuard {

  public record Limits(int perTenSeconds, int perFiveMinutes, int failuresPerMinute) {}

  /** Puerto de persistencia: así las instancias de Lambda comparten las expulsiones. */
  public interface BlockStore {
    Map<String, Instant> activeBlocks();

    void save(String key, Instant until);
  }

  private static final Logger log = LoggerFactory.getLogger(BurstGuard.class);

  /** Primera vez 1 min, si reincide en la hora 10 min, a la tercera 1 hora. */
  private static final List<Duration> ESCALATION =
      List.of(Duration.ofMinutes(1), Duration.ofMinutes(10), Duration.ofHours(1));

  private static final Duration REFRESH = Duration.ofSeconds(30);

  private static final int MAX_KEYS = 10_000;

  private final Limits limits;

  private final BlockStore store;

  private final Clock clock;

  private final Map<String, Instant> blocks = new HashMap<>();

  private final Map<String, Deque<Instant>> requests = new HashMap<>();

  private final Map<String, Deque<Instant>> failures = new HashMap<>();

  private final Map<String, List<Instant>> strikes = new HashMap<>();

  private Instant lastRefresh = Instant.MIN;

  public BurstGuard(Limits limits, BlockStore store, Clock clock) {
    this.limits = limits;
    this.store = store;
    this.clock = clock;
  }

  /** Tiempo que le queda de expulsión a la llave, si la tiene. */
  public synchronized Optional<Duration> blockedFor(String key) {
    Instant now = clock.instant();
    refreshIfStale(now);
    Instant until = blocks.get(key);
    if (until == null || !until.isAfter(now)) {
      return Optional.empty();
    }
    return Optional.of(Duration.between(now, until));
  }

  /** Cuenta una petición; devuelve la expulsión nueva si esta fue la que pasó el umbral. */
  public synchronized Optional<Duration> recordRequest(String key) {
    Instant now = clock.instant();
    Deque<Instant> window = slide(requests, key, now, Duration.ofMinutes(5));
    long lastTen = window.stream().filter(t -> t.isAfter(now.minusSeconds(10))).count();
    if (lastTen > limits.perTenSeconds() || window.size() > limits.perFiveMinutes()) {
      return Optional.of(block(key, now));
    }
    return Optional.empty();
  }

  /** Cuenta una respuesta 401 o 404 (alguien probando tokens o adivinando ids). */
  public synchronized Optional<Duration> recordFailure(String key) {
    Instant now = clock.instant();
    Deque<Instant> window = slide(failures, key, now, Duration.ofMinutes(1));
    return window.size() > limits.failuresPerMinute()
        ? Optional.of(block(key, now))
        : Optional.empty();
  }

  private Deque<Instant> slide(
      Map<String, Deque<Instant>> windows, String key, Instant now, Duration span) {
    if (windows.size() > MAX_KEYS) {
      // shortcut: ante una lluvia de llaves distintas se olvida todo; subir a LRU si hace falta.
      windows.clear();
    }
    Deque<Instant> window = windows.computeIfAbsent(key, k -> new ArrayDeque<>());
    window.addLast(now);
    Instant cutoff = now.minus(span);
    while (window.peekFirst().isBefore(cutoff)) {
      window.removeFirst();
    }
    return window;
  }

  private Duration block(String key, Instant now) {
    List<Instant> recent = strikes.computeIfAbsent(key, k -> new ArrayList<>());
    recent.removeIf(t -> t.isBefore(now.minus(Duration.ofHours(1))));
    Duration length = ESCALATION.get(Math.min(recent.size(), ESCALATION.size() - 1));
    recent.add(now);
    Instant until = now.plus(length);
    blocks.put(key, until);
    requests.remove(key);
    failures.remove(key);
    try {
      store.save(key, until);
    } catch (RuntimeException ex) {
      // La expulsión local sigue vigente aunque la base falle.
      log.warn("Block could not be persisted", ex);
    }
    log.warn("Temporary block key={} for={}", key, length);
    return length;
  }

  private void refreshIfStale(Instant now) {
    if (lastRefresh.plus(REFRESH).isAfter(now)) {
      return;
    }
    lastRefresh = now;
    try {
      store.activeBlocks().forEach((key, until) -> blocks.merge(key, until, this::later));
    } catch (RuntimeException ex) {
      log.warn("Blocks could not be refreshed", ex);
    }
  }

  private Instant later(Instant a, Instant b) {
    return a.isAfter(b) ? a : b;
  }
}
