// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.shared.aws.FreeTierGuardian.Tier;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FreeTierGuardianTest {

  private static final Instant DECEMBER = Instant.parse("2026-12-20T10:00:00Z");
  private static final Instant JANUARY = Instant.parse("2027-01-01T00:30:00Z");

  static class FakeSwitch implements FreeTierGuardian.Switch {
    boolean off;
    final Map<String, String> notes = new HashMap<>();

    @Override
    public boolean isOff() {
      return off;
    }

    @Override
    public void off(String reason) {
      off = true;
      notes.put(FreeTierGuardian.OFF_BY, reason);
    }

    @Override
    public void on() {
      off = false;
      notes.remove(FreeTierGuardian.OFF_BY);
    }

    @Override
    public Map<String, String> notes() {
      return Map.copyOf(notes);
    }

    @Override
    public void note(String key, String value) {
      notes.put(key, value);
    }
  }

  private final FakeSwitch api = new FakeSwitch();
  private final List<String> mails = new ArrayList<>();

  private void check(Instant now, double used, boolean cuts) {
    new FreeTierGuardian(List.of(new Tier("requests", 100, cuts, () -> used)), api, mails::add)
        .check(now);
  }

  @Test
  void normalUseSaysNothing() {
    check(DECEMBER, 49, true);
    assertThat(api.off).isFalse();
    assertThat(mails).isEmpty();
  }

  @Test
  void halfOfTheFreeTierIsToldOnceAMonth() {
    check(DECEMBER, 50, true);
    check(DECEMBER.plusSeconds(3600), 55, true);
    assertThat(mails).hasSize(1);
    check(JANUARY, 50, true);
    assertThat(mails).hasSize(2);
    assertThat(api.off).isFalse();
  }

  @Test
  void eightyPercentTurnsTheApiOffAndTheNewMonthTurnsItOn() {
    check(DECEMBER, 80, true);
    assertThat(api.off).isTrue();
    check(DECEMBER.plusSeconds(3600), 80, true);
    assertThat(mails).hasSize(1);
    check(JANUARY, 0, true);
    assertThat(api.off).isFalse();
  }

  @Test
  void whatSomeoneElseTurnedOffStaysOff() {
    api.off = true;
    check(JANUARY, 0, true);
    assertThat(api.off).isTrue();
    api.off("alarm");
    check(JANUARY, 0, true);
    assertThat(api.off).isTrue();
  }

  @Test
  void theSiteOnlyWarnsBecauseItNeverCharges() {
    check(DECEMBER, 95, false);
    assertThat(api.off).isFalse();
    assertThat(mails).hasSize(1);
  }

  @Test
  void whenAUseCannotBeReadItWarnsAndKeepsTheOthersGuarded() {
    api.off(FreeTierGuardian.QUOTA);
    List<Tier> tiers =
        List.of(
            new Tier(
                "broken",
                1,
                true,
                () -> {
                  throw new IllegalStateException("denied");
                }),
            new Tier("requests", 100, true, () -> 10.0));
    new FreeTierGuardian(tiers, api, mails::add).check(JANUARY);
    assertThat(mails).singleElement().asString().contains("broken");
    assertThat(api.off).as("no se prende a ciegas").isTrue();
    new FreeTierGuardian(
            List.of(tiers.getFirst(), new Tier("requests", 100, true, () -> 90.0)),
            new FakeSwitch(),
            mails::add)
        .check(DECEMBER);
    assertThat(mails).last().asString().contains("apagada");
  }
}
