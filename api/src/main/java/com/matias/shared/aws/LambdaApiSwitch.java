// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import java.util.Map;
import software.amazon.awssdk.services.lambda.LambdaClient;

/**
 * Prende y apaga {@code matias-api} con su concurrencia reservada: en 0, la dirección responde 429
 * sin ejecutar código, así que no cobra. Las etiquetas de la función guardan quién la apagó.
 */
final class LambdaApiSwitch implements FreeTierGuardian.Switch {

  private final LambdaClient lambda;
  private final String functionArn;
  // Null: sin reserva, la API usa lo que haya libre en la cuenta.
  private final Integer concurrency;

  LambdaApiSwitch(LambdaClient lambda, String functionArn, Integer concurrency) {
    this.lambda = lambda;
    this.functionArn = functionArn;
    this.concurrency = concurrency;
  }

  @Override
  public boolean isOff() {
    Integer reserved =
        lambda
            .getFunctionConcurrency(r -> r.functionName(functionArn))
            .reservedConcurrentExecutions();
    return reserved != null && reserved == 0;
  }

  @Override
  public void off(String reason) {
    // Primero se apaga: si la etiqueta fallara, lo importante ya está hecho.
    reserve(0);
    note(FreeTierGuardian.OFF_BY, reason);
  }

  @Override
  public void on() {
    if (concurrency == null) {
      lambda.deleteFunctionConcurrency(r -> r.functionName(functionArn));
    } else {
      reserve(concurrency);
    }
    lambda.untagResource(r -> r.resource(functionArn).tagKeys(FreeTierGuardian.OFF_BY));
  }

  @Override
  public Map<String, String> notes() {
    return lambda.listTags(r -> r.resource(functionArn)).tags();
  }

  @Override
  public void note(String key, String value) {
    lambda.tagResource(r -> r.resource(functionArn).tags(Map.of(key, value)));
  }

  private void reserve(int executions) {
    lambda.putFunctionConcurrency(
        r -> r.functionName(functionArn).reservedConcurrentExecutions(executions));
  }
}
