// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.shared.account.PersonalDataPort;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * Borra la cuenta (DELETE /v1/me): los datos de cada módulo, el usuario del proveedor y la huella
 * de la identidad. Sin una transacción que lo junte todo, porque DSQL no admite tantas filas en una
 * (ver {@code Batches}): si algo falla a mitad, la cuenta sigue viva y reintentar termina el
 * borrado. Escribe en serie, sin paralelismo (AGENTS.md §4).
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

  public void execute(String authSubject) {
    var user = users.findOrCreate(authSubject);
    ports.forEach(p -> p.deleteFor(user.id()));
    provider.deleteUser(authSubject);
    users.markDeleted(authSubject);
  }
}
