// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;

class SsmSecretTest {

  @Test
  void asksForTheDecryptedParameterWithASignature() throws Exception {
    var seen = new AtomicReference<String>();
    HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/",
        exchange -> {
          String body =
              new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
          var headers = exchange.getRequestHeaders();
          seen.set(
              headers.getFirst("Authorization")
                  + "|"
                  + headers.getFirst("X-Amz-Target")
                  + "|"
                  + body);
          byte[] answer =
              (body.contains("missing") ? "{}" : "{\"Parameter\":{\"Value\":\"s3cret\"}}")
                  .getBytes();
          exchange.sendResponseHeaders(body.contains("missing") ? 400 : 200, answer.length);
          exchange.getResponseBody().write(answer);
          exchange.close();
        });
    server.start();
    try {
      var secret =
          new SsmSecret(
              UrlConnectionHttpClient.create(),
              StaticCredentialsProvider.create(AwsBasicCredentials.create("id", "key")),
              URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/"),
              "us-east-1");
      assertThat(secret.read("/matias/vapid")).isEqualTo("s3cret");
      assertThat(seen.get())
          .contains("AWS4-HMAC-SHA256", "/us-east-1/ssm/aws4_request", "AmazonSSM.GetParameter")
          .contains("\"WithDecryption\":true");
      assertThatThrownBy(() -> secret.read("missing")).hasMessage("SSM answered 400");
    } finally {
      server.stop(0);
    }
  }
}
