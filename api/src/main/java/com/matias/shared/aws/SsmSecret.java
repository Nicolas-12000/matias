// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.http.ContentStreamProvider;
import software.amazon.awssdk.http.HttpExecuteRequest;
import software.amazon.awssdk.http.SdkHttpClient;
import software.amazon.awssdk.http.SdkHttpMethod;
import software.amazon.awssdk.http.SdkHttpRequest;
import software.amazon.awssdk.http.auth.aws.signer.AwsV4HttpSigner;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lee un secreto de SSM Parameter Store. Es la única operación que se usa, así que se pide a mano:
 * el cliente de SSM pesa varios MB y el paquete de Lambda tiene un tope de 50 MB (ADR-015).
 */
final class SsmSecret {

  private static final JsonMapper JSON = JsonMapper.shared();

  private final SdkHttpClient http;
  private final AwsCredentialsProvider credentials;
  private final URI endpoint;
  private final String region;

  SsmSecret(SdkHttpClient http, AwsCredentialsProvider credentials, URI endpoint, String region) {
    this.http = http;
    this.credentials = credentials;
    this.endpoint = endpoint;
    this.region = region;
  }

  String read(String name) {
    ContentStreamProvider body =
        ContentStreamProvider.fromUtf8String(
            JSON.writeValueAsString(Map.of("Name", name, "WithDecryption", true)));
    SdkHttpRequest request =
        SdkHttpRequest.builder()
            .uri(endpoint)
            .method(SdkHttpMethod.POST)
            .putHeader("Content-Type", "application/x-amz-json-1.1")
            .putHeader("X-Amz-Target", "AmazonSSM.GetParameter")
            .build();
    var signed =
        AwsV4HttpSigner.create()
            .sign(r ->
                r.identity(credentials.resolveCredentials())
                    .request(request)
                    .payload(body)
                    .putProperty(AwsV4HttpSigner.SERVICE_SIGNING_NAME, "ssm")
                    .putProperty(AwsV4HttpSigner.REGION_NAME, region));
    try {
      var response =
          http.prepareRequest(
                  HttpExecuteRequest.builder()
                      .request(signed.request())
                      .contentStreamProvider(signed.payload().orElse(body))
                      .build())
              .call();
      int status = response.httpResponse().statusCode();
      try (var content = response.responseBody().orElseThrow()) {
        if (status != 200) {
          // El cuerpo no se registra: solo hace falta saber que no se pudo.
          throw new IllegalStateException("SSM answered " + status);
        }
        String text = new String(content.readAllBytes(), StandardCharsets.UTF_8);
        return JSON.readTree(text).at("/Parameter/Value").asString();
      }
    } catch (IOException ex) {
      throw new IllegalStateException("SSM could not be reached", ex);
    }
  }
}
