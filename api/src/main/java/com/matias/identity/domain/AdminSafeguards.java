// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;

/**
 * Reglas que impiden que el admin se deje sin acceso a la administración. Quien actúa es siempre un
 * admin habilitado (lo exige la ruta), así que mientras no pueda tocar su propia cuenta nunca se
 * quita al último admin.
 */
public final class AdminSafeguards {

  private AdminSafeguards() {}

  /** Un admin no cambia su propio rol, ni se desactiva, ni se borra. */
  public static void requireNotSelf(String actorSubject, String targetSubject) {
    if (actorSubject.equals(targetSubject)) {
      throw forbidden("An admin cannot do this to its own account");
    }
  }

  private static RuleViolationException forbidden(String message) {
    return new RuleViolationException(ErrorCode.ADMIN_SELF_ACTION_FORBIDDEN, message);
  }
}
