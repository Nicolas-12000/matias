// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.IdentityUser;
import java.util.Optional;
import java.util.UUID;

/** Puerto de persistencia del módulo. */
public interface IdentityUserRepository {

  Optional<IdentityUser> findByAuthSubject(String authSubject);

  /** Inserta solo si no existe: dos primeras peticiones simultáneas no deben chocar. */
  void insertIfAbsent(UUID id, String authSubject);

  long countActive();

  /** Marca la cuenta como borrada y limpia sus datos personales. */
  void markDeleted(String authSubject);
}
