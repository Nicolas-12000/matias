// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.matias.shared.jobs.ScheduledJob;
import java.net.URI;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.services.cloudwatch.CloudWatchClient;
import software.amazon.awssdk.services.lambda.LambdaClient;
import software.amazon.awssdk.services.sns.SnsClient;

/**
 * Entrada de {@code matias-jobs} (ADR-015). Sin dirección pública: la despiertan el horario ({@code
 * {"jobs": ["guardian", "daily-notifications"]}}) y el aviso de apagado de SNS. Apagar y vigilar no
 * tocan Spring ni la base: funcionan aunque la base esté caída, y gastan menos.
 */
public class JobsLambda implements RequestHandler<Map<String, Object>, Void> {

  static final String GUARDIAN_JOB_NAME = "guardian";

  private static final Logger log = LoggerFactory.getLogger(JobsLambda.class);

  private final FreeTierGuardian.Switch api;
  private final Runnable checkFreeTier;
  private final Supplier<List<ScheduledJob>> jobs;

  public JobsLambda() {
    String concurrency = env("MATIAS_API_CONCURRENCY");
    LambdaClient lambda =
        LambdaClient.builder().httpClientBuilder(UrlConnectionHttpClient.builder()).build();
    CloudWatchClient cloudWatch =
        CloudWatchClient.builder().httpClientBuilder(UrlConnectionHttpClient.builder()).build();
    SnsClient sns =
        SnsClient.builder().httpClientBuilder(UrlConnectionHttpClient.builder()).build();
    this.api =
        new LambdaApiSwitch(
            lambda,
            env("MATIAS_API_FUNCTION_ARN"),
            concurrency.isEmpty() ? null : Integer.valueOf(concurrency));
    this.checkFreeTier =
        () -> {
          Instant now = Instant.now();
          new FreeTierGuardian(
                  new MonthUsage(cloudWatch, now)
                      .tiers(
                          Double.parseDouble(env("MATIAS_LAMBDA_GB")),
                          env("MATIAS_DSQL_CLUSTER_ID"),
                          env("MATIAS_AMPLIFY_APP"),
                          env("MATIAS_AMPLIFY_ENVIRONMENT")),
                  api,
                  text ->
                      sns.publish(r ->
                          r.topicArn(env("MATIAS_OWNER_TOPIC_ARN"))
                              .subject("M.A.T.I.A.S.")
                              .message(text)))
              .check(now);
        };
    this.jobs = SpringJobs::all;
  }

  JobsLambda(
      FreeTierGuardian.Switch api, Runnable checkFreeTier, Supplier<List<ScheduledJob>> jobs) {
    this.api = api;
    this.checkFreeTier = checkFreeTier;
    this.jobs = jobs;
  }

  @Override
  public Void handleRequest(Map<String, Object> event, Context context) {
    if (event.containsKey("Records")) {
      // Solo el tema de apagado está suscrito: llegue lo que llegue, es apagar.
      api.off("alarm");
      log.warn("API turned off by an alarm");
      return null;
    }
    if (event.get("jobs") instanceof List<?> names) {
      names.forEach(name -> run(String.valueOf(name)));
      return null;
    }
    throw new IllegalArgumentException("Unknown event");
  }

  /** Uno que falla no frena a los demás, y no se reintenta: repetiría los avisos ya enviados. */
  private void run(String name) {
    try {
      if (GUARDIAN_JOB_NAME.equals(name)) {
        checkFreeTier.run();
        return;
      }
      var matching = jobs.get().stream().filter(job -> job.name().equals(name)).toList();
      if (matching.isEmpty()) {
        throw new IllegalArgumentException("No job with that name");
      }
      matching.forEach(ScheduledJob::run);
    } catch (RuntimeException ex) {
      log.error("Job {} failed", name, ex);
    }
  }

  private static String env(String name) {
    String value = System.getenv(name);
    if (value == null) {
      throw new IllegalStateException(name + " is not set");
    }
    return value;
  }

  /** La aplicación completa, solo si un trabajo la necesita, y una vez por instancia. */
  private static final class SpringJobs {
    private static final List<ScheduledJob> ALL = start();

    private static List<ScheduledJob> start() {
      String region = env("AWS_REGION");
      var ssm =
          new SsmSecret(
              UrlConnectionHttpClient.create(),
              DefaultCredentialsProvider.builder().build(),
              URI.create("https://ssm." + region + ".amazonaws.com/"),
              region);
      // Solo esta función envía avisos: la API nunca tiene la llave.
      System.setProperty(
          "matias.push.vapid.private-key", ssm.read(env("MATIAS_VAPID_PRIVATE_KEY_PARAMETER")));
      return List.copyOf(ApiLambda.context().getBeansOfType(ScheduledJob.class).values());
    }

    static List<ScheduledJob> all() {
      return ALL;
    }
  }
}
