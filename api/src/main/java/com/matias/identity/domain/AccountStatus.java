// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.domain;

/** Estado de una cuenta que ve el admin. La fuente es el proveedor de identidad. */
public enum AccountStatus {
  /** Invitada y todavía no cambió la contraseña temporal. */
  INVITED,
  ACTIVE,
  /** Desactivada por el admin: no puede iniciar sesión ni usar un token vigente. */
  DISABLED
}
