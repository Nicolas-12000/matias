// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.api;

/**
 * Cómo se crean las cuentas. En v1.0 hay una sola implementación, `AdminInviteOnlyProvisioning`:
 * nadie crea su propia cuenta. Abrir el registro es otra implementación, con su ADR, sin tocar lo
 * demás.
 */
public interface AccountProvisioning {

  /** Resultado de una invitación: el `sub` de la cuenta nueva. */
  record Invitation(String subject, String email, String displayName, Role role) {}

  Invitation invite(String email, String displayName, Role role);
}
