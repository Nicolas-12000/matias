// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;

class BurstGuardTest {

  private static final class MutableClock extends Clock {
    Instant now = Instant.parse("2026-12-17T10:00:00Z");

    @Override
    public java.time.ZoneId getZone() {
      return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(java.time.ZoneId zone) {
      return this;
    }

    @Override
    public Instant instant() {
      return now;
    }
  }

  private static final class MemoryStore implements BurstGuard.BlockStore {
    final Map<String, Instant> saved = new HashMap<>();

    @Override
    public Map<String, Instant> activeBlocks() {
      return saved;
    }

    @Override
    public void save(String key, Instant until) {
      saved.put(key, until);
    }
  }

  private final MutableClock clock = new MutableClock();
  private final MemoryStore store = new MemoryStore();
  private final BurstGuard guard = new BurstGuard(new BurstGuard.Limits(20, 300, 30), store, clock);

  @Test
  void aHumanPaceNeverTripsIt() {
    for (int i = 0; i < 200; i++) {
      assertThat(guard.recordRequest("sub:a")).isEmpty();
      clock.now = clock.now.plusSeconds(2);
    }
    assertThat(guard.blockedFor("sub:a")).isEmpty();
  }

  @Test
  void twentyOneRequestsInTenSecondsBlockForAMinuteAndItExpires() {
    for (int i = 0; i < 20; i++) {
      assertThat(guard.recordRequest("sub:a")).isEmpty();
    }
    assertThat(guard.recordRequest("sub:a")).contains(Duration.ofMinutes(1));
    assertThat(guard.blockedFor("sub:a")).isPresent();
    assertThat(guard.blockedFor("sub:other")).isEmpty();
    assertThat(store.saved).containsKey("sub:a");

    clock.now = clock.now.plusSeconds(61);
    assertThat(guard.blockedFor("sub:a")).isEmpty();
  }

  @Test
  void repeatingWithinTheHourEscalatesToTenMinutesThenAnHour() {
    for (Duration expected :
        new Duration[] {Duration.ofMinutes(1), Duration.ofMinutes(10), Duration.ofHours(1)}) {
      java.util.Optional<Duration> result = java.util.Optional.empty();
      for (int i = 0; i < 21; i++) {
        result = guard.recordRequest("sub:a");
      }
      assertThat(result).contains(expected);
      clock.now = clock.now.plus(expected).plusSeconds(1);
    }
  }

  @Test
  void manyFailuresFromOneIpBlockIt() {
    for (int i = 0; i < 30; i++) {
      assertThat(guard.recordFailure("ip:x")).isEmpty();
    }
    assertThat(guard.recordFailure("ip:x")).isPresent();
  }

  @Test
  void anotherInstanceSeesTheBlockAfterTheRefresh() {
    store.saved.put("sub:z", clock.now.plusSeconds(300));
    // Primera lectura: refresca y ve el bloqueo guardado por otra instancia.
    assertThat(guard.blockedFor("sub:z")).isPresent();
  }
}
