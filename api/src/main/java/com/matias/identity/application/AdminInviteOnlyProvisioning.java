// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.api.AccountProvisioning;
import com.matias.identity.api.Role;
import org.springframework.stereotype.Component;

/**
 * Alta por invitación del admin (ADR-006): el proveedor crea la cuenta y envía la contraseña
 * temporal.
 */
@Component
class AdminInviteOnlyProvisioning implements AccountProvisioning {

  private final IdentityProviderAdmin provider;

  AdminInviteOnlyProvisioning(IdentityProviderAdmin provider) {
    this.provider = provider;
  }

  @Override
  public Invitation invite(String email, String displayName, Role role) {
    var account = provider.createUser(email, displayName, role);
    return new Invitation(
        account.subject(), account.email(), account.displayName(), account.role());
  }
}
