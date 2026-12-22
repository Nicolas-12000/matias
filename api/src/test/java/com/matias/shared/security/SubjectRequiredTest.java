// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.security.oauth2.jwt.Jwt;

/** Sin `sub` todas las cuentas serían la misma para la expulsión por ráfaga y para los datos. */
class SubjectRequiredTest {

  @ParameterizedTest
  @CsvSource(
      value = {"user-1,false", "'',true", "'  ',true", "null,true"},
      nullValues = "null")
  void tokensWithoutSubjectAreRejected(String subject, boolean rejected) {
    Jwt.Builder token = Jwt.withTokenValue("t").header("alg", "RS256").claim("iss", "x");
    if (subject != null) {
      token.subject(subject);
    }

    assertEquals(
        rejected, new SecurityConfig().subjectRequired().validate(token.build()).hasErrors());
  }
}
