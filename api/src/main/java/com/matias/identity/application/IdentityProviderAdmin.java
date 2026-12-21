// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.api.Role;
import com.matias.identity.domain.AccountStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Puerto del proveedor de identidad (Cognito en AWS). Solo `identity.infrastructure` lo implementa
 * y llama a las APIs de administración del proveedor.
 */
public interface IdentityProviderAdmin {

  /** Cuenta tal como la ve el proveedor; el correo nunca se guarda en nuestra base. */
  record ProviderAccount(
      String subject,
      String email,
      String displayName,
      Role role,
      AccountStatus status,
      Instant createdAt) {}

  /** Crea la cuenta y envía la invitación. USER_ALREADY_EXISTS si el correo ya tiene cuenta. */
  ProviderAccount createUser(String email, String displayName, Role role);

  /** Reenvía la invitación. INVITATION_NOT_RESENDABLE si la cuenta ya entró. */
  void resendInvitation(String authSubject);

  /** Desactivar cierra también las sesiones de la persona. Repetirlo deja el mismo resultado. */
  void setEnabled(String authSubject, boolean enabled);

  void setRole(String authSubject, Role role);

  Optional<ProviderAccount> findUser(String authSubject);

  // shortcut: sin paginar, son 2 a 5 cuentas; paginar con el token del proveedor si pasan de ~60
  List<ProviderAccount> listUsers();

  /**
   * Borra al usuario en el proveedor. Debe ser idempotente: borrar a quien ya no existe es éxito.
   */
  void deleteUser(String authSubject);
}
