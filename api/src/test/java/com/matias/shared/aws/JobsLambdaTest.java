// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.shared.jobs.ScheduledJob;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class JobsLambdaTest {

  private final FreeTierGuardianTest.FakeSwitch api = new FreeTierGuardianTest.FakeSwitch();
  private final List<String> ran = new ArrayList<>();

  private ScheduledJob job(String name, String mark) {
    return new ScheduledJob() {
      @Override
      public String name() {
        return name;
      }

      @Override
      public void run() {
        ran.add(mark);
      }
    };
  }

  @Test
  void anAlarmTurnsTheApiOffWithoutStartingTheApplication() {
    new JobsLambda(
            api,
            () -> ran.add("guardian"),
            () -> {
              throw new AssertionError("Spring");
            })
        .handleRequest(Map.of("Records", List.of(Map.of("EventSource", "aws:sns"))), null);
    assertThat(api.off).isTrue();
    assertThat(api.notes).containsEntry(FreeTierGuardian.OFF_BY, "alarm");
    assertThat(ran).isEmpty();
  }

  @Test
  void theScheduleRunsEveryJobWithThatNameEvenIfTheGuardianFails() {
    new JobsLambda(
            api,
            () -> {
              throw new IllegalStateException("denied");
            },
            () -> List.of(job("cleanup", "a"), job("cleanup", "b"), job("other", "c")))
        .handleRequest(Map.of("jobs", List.of("guardian", "cleanup")), null);
    assertThat(ran).containsExactly("a", "b");
  }

  @Test
  void anUnknownEventIsAnError() {
    var lambda = new JobsLambda(api, () -> {}, List::of);
    assertThatThrownBy(() -> lambda.handleRequest(Map.of("hola", 1), null))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
