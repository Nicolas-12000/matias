// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.TestcontainersConfiguration;
import java.io.IOException;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * Peticiones que Tomcat rechaza antes de llegar a Spring: el error es el mismo problema JSON de §8,
 * sin la página HTML del servidor, y lleva las cabeceras de seguridad.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ContainerErrorResponseTest {

  @Value("${local.server.port}")
  int port;

  private String send(String rawRequest) throws IOException {
    try (Socket socket = new Socket("localhost", port)) {
      socket.getOutputStream().write(rawRequest.getBytes(StandardCharsets.ISO_8859_1));
      return new String(socket.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
    }
  }

  @Test
  void malformedRequestGetsAProblemInsteadOfTheServerErrorPage() throws IOException {
    String response = send("GET /v1/health HTTP/1.1\r\nHost: x\r\nBad Header\r\n\r\n");

    assertThat(response).startsWith("HTTP/1.1 400");
    assertThat(response).containsIgnoringCase("Content-Type: application/problem+json");
    assertThat(response).contains("Content-Security-Policy: default-src 'none'");
    assertThat(response).contains("Permissions-Policy:");
    assertThat(response).contains("\"code\":\"VALIDATION_FAILED\"").contains("\"errorId\":\"MAT-");
    assertThat(response).doesNotContainIgnoringCase("tomcat").doesNotContain("<html");
  }
}
