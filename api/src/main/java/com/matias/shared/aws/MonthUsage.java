// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.ToDoubleFunction;
import software.amazon.awssdk.services.cloudwatch.CloudWatchClient;
import software.amazon.awssdk.services.cloudwatch.model.Datapoint;
import software.amazon.awssdk.services.cloudwatch.model.Dimension;
import software.amazon.awssdk.services.cloudwatch.model.Statistic;

/**
 * Lo usado este mes según CloudWatch. Con {@code GetMetricStatistics}, que entra en el millón de
 * llamadas gratis; {@code GetMetricData} se cobra siempre. Los meses de AWS van en UTC.
 */
final class MonthUsage {

  private static final int DAY = (int) Duration.ofDays(1).toSeconds();

  private final CloudWatchClient cloudWatch;
  private final Instant now;

  MonthUsage(CloudWatchClient cloudWatch, Instant now) {
    this.cloudWatch = cloudWatch;
    this.now = now;
  }

  /** Los siete recursos de AGENTS.md §10.5 que tienen métrica. */
  List<FreeTierGuardian.Tier> tiers(
      double lambdaGb, String clusterId, String amplifyApp, String amplifyEnvironment) {
    var tiers = new ArrayList<FreeTierGuardian.Tier>();
    tiers.add(
        tier("lambda-requests", 1_000_000, true, () -> sum("AWS/Lambda", "Invocations", Map.of())));
    // Duration no incluye el arranque; por eso se corta al 80 % y no al 100 %.
    tiers.add(
        tier(
            "lambda-compute",
            400_000,
            true,
            () -> sum("AWS/Lambda", "Duration", Map.of()) / 1000 * lambdaGb));
    var cluster = Map.of("ClusterId", clusterId);
    tiers.add(
        tier("database-compute", 100_000, true, () -> sum("AWS/AuroraDSQL", "TotalDPU", cluster)));
    tiers.add(
        tier(
            "database-storage",
            1e9,
            true,
            () -> latest("AWS/AuroraDSQL", "ClusterStorageSize", cluster)));
    tiers.add(tier("logs", 5e9, true, () -> sum("AWS/Logs", "IncomingBytes", Map.of())));
    if (!amplifyApp.isEmpty()) {
      var site = Map.of("AppName", amplifyApp, "EnvironmentName", amplifyEnvironment);
      // El plan Basic se pausa solo y no cobra: aquí basta con avisar.
      tiers.add(
          tier("site-requests", 1e6, false, () -> sum("AWS/AmplifyGen3", "WebRequests", site)));
      tiers.add(
          tier(
              "site-transfer",
              100e9,
              false,
              () -> sum("AWS/AmplifyGen3", "WebDataTransferOut", site)));
    }
    return tiers;
  }

  private static FreeTierGuardian.Tier tier(
      String name, double free, boolean cuts, java.util.function.Supplier<Double> used) {
    return new FreeTierGuardian.Tier(name, free, cuts, used);
  }

  private double sum(String namespace, String metric, Map<String, String> dimensions) {
    Instant start =
        now.atOffset(ZoneOffset.UTC).withDayOfMonth(1).truncatedTo(ChronoUnit.DAYS).toInstant();
    List<Double> days = read(namespace, metric, dimensions, start, Statistic.SUM, Datapoint::sum);
    // El primer día del mes puede no haber datos todavía; después, vacío es que la métrica cambió
    // de nombre.
    if (days.isEmpty() && now.isAfter(start.plus(Duration.ofDays(1)))) {
      throw new IllegalStateException("no data for " + metric);
    }
    return days.stream().mapToDouble(Double::doubleValue).sum();
  }

  private double latest(String namespace, String metric, Map<String, String> dimensions) {
    Instant start = now.minus(Duration.ofDays(2));
    return read(namespace, metric, dimensions, start, Statistic.MAXIMUM, Datapoint::maximum)
        .stream()
        .mapToDouble(Double::doubleValue)
        .max()
        .orElseThrow(() -> new IllegalStateException("no data for " + metric));
  }

  private List<Double> read(
      String namespace,
      String metric,
      Map<String, String> dimensions,
      Instant start,
      Statistic statistic,
      ToDoubleFunction<Datapoint> value) {
    List<Dimension> by =
        dimensions.entrySet().stream()
            .map(e -> Dimension.builder().name(e.getKey()).value(e.getValue()).build())
            .toList();
    return cloudWatch
        .getMetricStatistics(r ->
            r.namespace(namespace)
                .metricName(metric)
                .dimensions(by)
                .startTime(start)
                .endTime(now)
                .period(DAY)
                .statistics(statistic))
        .datapoints()
        .stream()
        .map(d -> value.applyAsDouble(d))
        .toList();
  }
}
