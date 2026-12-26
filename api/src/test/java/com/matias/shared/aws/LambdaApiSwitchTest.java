// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.lambda.LambdaClient;
import software.amazon.awssdk.services.lambda.model.DeleteFunctionConcurrencyRequest;
import software.amazon.awssdk.services.lambda.model.DeleteFunctionConcurrencyResponse;
import software.amazon.awssdk.services.lambda.model.GetFunctionConcurrencyRequest;
import software.amazon.awssdk.services.lambda.model.GetFunctionConcurrencyResponse;
import software.amazon.awssdk.services.lambda.model.PutFunctionConcurrencyRequest;
import software.amazon.awssdk.services.lambda.model.PutFunctionConcurrencyResponse;
import software.amazon.awssdk.services.lambda.model.TagResourceRequest;
import software.amazon.awssdk.services.lambda.model.TagResourceResponse;
import software.amazon.awssdk.services.lambda.model.UntagResourceRequest;
import software.amazon.awssdk.services.lambda.model.UntagResourceResponse;

class LambdaApiSwitchTest {

  /** Lo que AWS guarda de la función; sin reserva, el valor no viene. */
  private static final class FakeLambda implements LambdaClient {
    Integer reserved;
    final Map<String, String> tags = new HashMap<>();

    @Override
    public GetFunctionConcurrencyResponse getFunctionConcurrency(GetFunctionConcurrencyRequest r) {
      return GetFunctionConcurrencyResponse.builder()
          .reservedConcurrentExecutions(reserved)
          .build();
    }

    @Override
    public PutFunctionConcurrencyResponse putFunctionConcurrency(PutFunctionConcurrencyRequest r) {
      reserved = r.reservedConcurrentExecutions();
      return PutFunctionConcurrencyResponse.builder().build();
    }

    @Override
    public DeleteFunctionConcurrencyResponse deleteFunctionConcurrency(
        DeleteFunctionConcurrencyRequest r) {
      reserved = null;
      return DeleteFunctionConcurrencyResponse.builder().build();
    }

    @Override
    public TagResourceResponse tagResource(TagResourceRequest r) {
      tags.putAll(r.tags());
      return TagResourceResponse.builder().build();
    }

    @Override
    public UntagResourceResponse untagResource(UntagResourceRequest r) {
      r.tagKeys().forEach(tags::remove);
      return UntagResourceResponse.builder().build();
    }

    @Override
    public String serviceName() {
      return "lambda";
    }

    @Override
    public void close() {
      // Nada que cerrar.
    }
  }

  private final FakeLambda lambda = new FakeLambda();

  @Test
  void withoutAReservationOffIsZeroAndOnRemovesTheLimit() {
    var api = new LambdaApiSwitch(lambda, "arn", null);
    assertThat(api.isOff()).isFalse();
    api.off(FreeTierGuardian.QUOTA);
    assertThat(lambda.reserved).isZero();
    assertThat(api.isOff()).isTrue();
    assertThat(lambda.tags).containsEntry(FreeTierGuardian.OFF_BY, FreeTierGuardian.QUOTA);
    api.on();
    assertThat(lambda.reserved).isNull();
    assertThat(api.isOff()).isFalse();
    assertThat(lambda.tags).isEmpty();
  }

  @Test
  void withAReservationOnRestoresIt() {
    var api = new LambdaApiSwitch(lambda, "arn", 5);
    api.off("alarm");
    assertThat(api.isOff()).isTrue();
    api.on();
    assertThat(lambda.reserved).isEqualTo(5);
  }
}
