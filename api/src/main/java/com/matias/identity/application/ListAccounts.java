// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import java.util.List;
import org.springframework.stereotype.Service;

/** Lista las cuentas: nombre, correo, rol y estado. Nunca datos de entrenamiento. */
@Service
public class ListAccounts {

  private final IdentityProviderAdmin provider;

  ListAccounts(IdentityProviderAdmin provider) {
    this.provider = provider;
  }

  public List<ProviderAccount> execute() {
    return provider.listUsers();
  }
}
