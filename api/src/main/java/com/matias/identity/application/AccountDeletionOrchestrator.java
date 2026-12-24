// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.shared.account.PersonalDataPort;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Borra la cuenta (DELETE /v1/me): los datos de cada módulo, la huella de la identidad y el usuario
 * del proveedor. Todo en una transacción: si el proveedor falla, no se pierde nada y la persona
 * puede reintentar. Escribe en serie, sin paralelismo (AGENTS.md §4).
 */
@Service
public class AccountDeletionOrchestrator {

  private final IdentityUsers users;

  private final List<PersonalDataPort> ports;

  private final IdentityProviderAdmin provider;

  AccountDeletionOrchestrator(
      IdentityUsers users, List<PersonalDataPort> ports, IdentityProviderAdmin provider) {
    this.users = users;
    this.ports = ports;
    this.provider = provider;
  }

  // Más que los 5 s de siempre: también llama a Cognito.
  @Transactional(timeout = 9)
  public void execute(String authSubject) {
    var user = users.findOrCreate(authSubject);
    ports.forEach(p -> p.deleteFor(user.id()));
    users.markDeleted(authSubject);
    provider.deleteUser(authSubject);
  }
}
