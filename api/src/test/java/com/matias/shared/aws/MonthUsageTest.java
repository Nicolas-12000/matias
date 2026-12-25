// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import java.time.Instant;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.cloudwatch.CloudWatchClient;
import software.amazon.awssdk.services.cloudwatch.model.Datapoint;
import software.amazon.awssdk.services.cloudwatch.model.GetMetricStatisticsRequest;
import software.amazon.awssdk.services.cloudwatch.model.GetMetricStatisticsResponse;

class MonthUsageTest {

  private static Supplier<Double> tier(String name, String now, Datapoint... points) {
    CloudWatchClient cloudWatch =
        new CloudWatchClient() {
          @Override
          public GetMetricStatisticsResponse getMetricStatistics(GetMetricStatisticsRequest r) {
            return GetMetricStatisticsResponse.builder().datapoints(List.of(points)).build();
          }

          @Override
          public String serviceName() {
            return "cloudwatch";
          }

          @Override
          public void close() {}
        };
    return new MonthUsage(cloudWatch, Instant.parse(now))
        .tiers(1, "c", "", "").stream()
            .filter(t -> t.name().equals(name))
            .findFirst()
            .orElseThrow()
            .used();
  }

  @Test
  void addsTheDaysOfTheMonth() {
    var day = Datapoint.builder().sum(40.0).build();
    assertThat(tier("database-compute", "2026-12-20T10:00:00Z", day, day).get()).isEqualTo(80);
  }

  @Test
  void aMetricWithoutDataIsUnreadableAndNotZero() {
    assertThatIllegalStateException()
        .isThrownBy(() -> tier("database-compute", "2026-12-20T10:00:00Z").get());
    assertThatIllegalStateException()
        .isThrownBy(() -> tier("database-storage", "2026-12-20T10:00:00Z").get());
    assertThat(tier("database-compute", "2026-12-01T10:00:00Z").get()).isZero();
  }
}
