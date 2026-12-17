// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.IdentityUser;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class IdentityUsers {

  private final IdentityUserRepository repository;

  IdentityUsers(IdentityUserRepository repository) {
    this.repository = repository;
  }

  /** Busca el usuario del `sub` del token y lo crea en el primer acceso. */
  public IdentityUser findOrCreate(String authSubject) {
    return repository
        .findByAuthSubject(authSubject)
        .orElseGet(() -> {
          repository.insertIfAbsent(UUID.randomUUID(), authSubject);
          return repository
              .findByAuthSubject(authSubject)
              .orElseThrow(() ->
                  new IllegalStateException("User could not be created for the given subject"));
        });
  }
}
