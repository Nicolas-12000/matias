// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Perfil interno de una cuenta. El rol no se guarda: sale del token. */
public record IdentityUser(
    UUID id,
    String authSubject,
    String displayName,
    String timeZone,
    String consentVersion,
    Instant consentAt,
    LocalDate birthDate) {

  public boolean consentAccepted() {
    return consentVersion != null;
  }
}
