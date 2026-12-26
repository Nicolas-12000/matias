// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

/**
 * El registro propio está cerrado en v1.0 (ADR-006): `MATIAS_SIGNUP_MODE` solo admite ADMIN_ONLY y
 * cualquier otro valor hace fallar el arranque. Abrirlo exige un ADR y otra implementación de
 * `AccountProvisioning`.
 */
@Configuration
class SignupMode {

  static final String ADMIN_ONLY = "ADMIN_ONLY";

  private final String mode;

  SignupMode(@Value("${matias.signup.mode:ADMIN_ONLY}") String mode) {
    this.mode = mode;
  }

  @PostConstruct
  void validate() {
    if (!ADMIN_ONLY.equals(mode)) {
      throw new IllegalStateException(
          "MATIAS_SIGNUP_MODE must be ADMIN_ONLY in v1.0, got: " + mode);
    }
  }
}
