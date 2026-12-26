// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class SignupModeTest {

  @Test
  void onlyAdminOnlyIsAccepted() {
    assertThatCode(() -> new SignupMode("ADMIN_ONLY").validate()).doesNotThrowAnyException();
  }

  @Test
  void anyOtherModeStopsTheStartup() {
    assertThatThrownBy(() -> new SignupMode("OPEN").validate())
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("ADMIN_ONLY");
  }
}
