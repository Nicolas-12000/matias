// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class ErrorCodeTest {

  @Test
  void everyCodeHasTitleAndErrorStatus() {
    assertThat(ErrorCode.values())
        .allSatisfy(code -> {
          assertThat(code.title()).isNotBlank();
          assertThat(code.status().isError()).isTrue();
        });
  }

  @Test
  void typeUriIsKebabCase() {
    assertThat(ErrorCode.ROUTINE_NOT_FOUND.type())
        .hasToString("https://matias.app/errors/routine-not-found");
  }

  @Test
  void retryableMatchesCatalog() {
    assertThat(Arrays.stream(ErrorCode.values()).filter(ErrorCode::retryable))
        .containsExactlyInAnyOrder(
            ErrorCode.SYNC_RETRY_LATER,
            ErrorCode.CLIENT_UPDATE_REQUIRED,
            ErrorCode.IDEMPOTENCY_KEY_REUSED,
            ErrorCode.TEMPORARILY_BLOCKED,
            ErrorCode.SERVICE_BUSY,
            ErrorCode.SERVICE_UNAVAILABLE,
            ErrorCode.INVITATION_DELIVERY_FAILED,
            ErrorCode.INTERNAL_ERROR);
  }

  @Test
  void forStatusFallsBackToGenericCodes() {
    assertThat(ErrorCode.forStatus(HttpStatus.NOT_FOUND)).isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    assertThat(ErrorCode.forStatus(HttpStatus.METHOD_NOT_ALLOWED))
        .isEqualTo(ErrorCode.VALIDATION_FAILED);
    assertThat(ErrorCode.forStatus(HttpStatus.BAD_GATEWAY)).isEqualTo(ErrorCode.INTERNAL_ERROR);
  }
}
