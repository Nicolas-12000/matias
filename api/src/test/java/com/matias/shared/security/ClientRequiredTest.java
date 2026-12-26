// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.security.oauth2.jwt.Jwt;

/** Un token válido del mismo emisor, pero pedido por otra aplicación o de otro tipo, no entra. */
class ClientRequiredTest {

  private static final String HTTPS = "https://issuer.example";

  static Stream<Arguments> tokens() {
    return Stream.of(
        Arguments.of(Map.of("client_id", "web", "token_use", "access"), false),
        Arguments.of(Map.of("aud", List.of("web")), false),
        Arguments.of(Map.of("client_id", "other", "token_use", "access"), true),
        Arguments.of(Map.of("aud", List.of("other")), true),
        Arguments.of(Map.of("aud", List.of("web"), "token_use", "id"), true),
        Arguments.of(Map.of("scope", "x"), true));
  }

  @ParameterizedTest
  @MethodSource("tokens")
  void onlyAccessTokensOfTheWebAreAccepted(Map<String, Object> claims, boolean rejected) {
    assertEquals(rejected, validate(HTTPS, "web", claims));
  }

  @Test
  void theLocalIssuerWorksWithoutAClient() {
    assertEquals(false, validate("http://localhost:9000/default", "", Map.of("scope", "x")));
  }

  @Test
  void aRealIssuerWithoutAClientStopsTheStartup() {
    assertThrows(IllegalStateException.class, () -> new SecurityConfig().clientRequired(HTTPS, ""));
  }

  private static boolean validate(String issuer, String client, Map<String, Object> claims) {
    Jwt token =
        Jwt.withTokenValue("t").header("alg", "RS256").claims(c -> c.putAll(claims)).build();
    return new SecurityConfig().clientRequired(issuer, client).validate(token).hasErrors();
  }
}
