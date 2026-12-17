// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

class JwtRolesConverterTest {

  private static Jwt jwtWith(String claim, Object value) {
    Jwt.Builder builder = Jwt.withTokenValue("token").header("alg", "none").subject("user-1");
    if (value != null) {
      builder.claim(claim, value);
    }
    return builder.build();
  }

  private static List<String> names(JwtRolesConverter converter, Jwt jwt) {
    return converter.convert(jwt).stream().map(GrantedAuthority::getAuthority).toList();
  }

  @Test
  void everyAuthenticatedUserIsUser() {
    assertThat(names(new JwtRolesConverter("cognito:groups"), jwtWith("cognito:groups", null)))
        .containsExactly("ROLE_USER");
  }

  @Test
  void adminGroupAddsAdminRole() {
    assertThat(
            names(
                new JwtRolesConverter("cognito:groups"),
                jwtWith("cognito:groups", List.of("admin"))))
        .containsExactlyInAnyOrder("ROLE_USER", "ROLE_ADMIN");
  }

  @Test
  void otherGroupsDoNotGrantAdmin() {
    assertThat(
            names(
                new JwtRolesConverter("cognito:groups"),
                jwtWith("cognito:groups", List.of("coach"))))
        .containsExactly("ROLE_USER");
  }

  @Test
  void claimNameIsConfigurable() {
    JwtRolesConverter converter = new JwtRolesConverter("roles");
    assertThat(names(converter, jwtWith("roles", List.of("admin")))).contains("ROLE_ADMIN");
    assertThat(names(converter, jwtWith("cognito:groups", List.of("admin"))))
        .containsExactly("ROLE_USER");
  }
}
