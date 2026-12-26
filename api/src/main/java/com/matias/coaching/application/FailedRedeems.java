// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Freno contra adivinar códigos: cinco fallos por hora y persona (REQ-COACH-4). */
@Component
class FailedRedeems {

  static final int MAX_PER_HOUR = 5;

  private final InviteCodes codes;

  FailedRedeems(InviteCodes codes) {
    this.codes = codes;
  }

  void requireAllowed(UUID userId) {
    if (codes.failuresInLastHour(userId) >= MAX_PER_HOUR) {
      throw new RuleViolationException(
          ErrorCode.TEMPORARILY_BLOCKED, "Too many failed coach codes in the last hour");
    }
  }

  /**
   * En su propia transacción: el fallo hace retroceder la de quien llama y el intento debe quedar.
   * shortcut: usa una segunda conexión mientras la primera espera; cambiarlo si una instancia llega
   * a atender muchos canjes a la vez.
   */
  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void record(UUID userId) {
    codes.recordFailure(userId);
  }
}
