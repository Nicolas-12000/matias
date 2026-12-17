// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

/** Puerto del proveedor de identidad (Cognito en AWS). Borrar la cuenta también lo borra a él. */
public interface IdentityProviderAdmin {

  /**
   * Borra al usuario en el proveedor. Debe ser idempotente: borrar a quien ya no existe es éxito.
   */
  void deleteUser(String authSubject);
}
