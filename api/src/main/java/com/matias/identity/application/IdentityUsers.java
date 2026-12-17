// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.IdentityUser;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class IdentityUsers {

  private final IdentityUserRepository repository;

  private final int maxUsers;

  // El sub de un usuario nunca cambia de id: se evita una consulta a la base por petición.
  // shortcut: la caché no se invalida; borrar cuenta (DELETE /v1/me) debe llamar a forget().
  private final ConcurrentHashMap<String, UUID> ids = new ConcurrentHashMap<>();

  IdentityUsers(
      IdentityUserRepository repository, @Value("${matias.limits.max-users}") int maxUsers) {
    this.repository = repository;
    this.maxUsers = maxUsers;
  }

  /** Id del dueño para el `sub` del token. Camino caliente: casi siempre sale de memoria. */
  public UUID idFor(String authSubject) {
    return ids.computeIfAbsent(authSubject, sub -> findOrCreate(sub).id());
  }

  public void forget(String authSubject) {
    ids.remove(authSubject);
  }

  /** Busca el usuario del `sub` del token y lo crea en el primer acceso. */
  public IdentityUser findOrCreate(String authSubject) {
    return repository
        .findByAuthSubject(authSubject)
        .orElseGet(() -> {
          // Tope de cuentas (AGENTS.md §10.4): el registro lo cierra Cognito; esto es la segunda
          // llave.
          if (repository.countActive() >= maxUsers) {
            throw new RuleViolationException(ErrorCode.AUTH_FORBIDDEN, "User limit reached");
          }
          repository.insertIfAbsent(UUID.randomUUID(), authSubject);
          return repository
              .findByAuthSubject(authSubject)
              // La cuenta existe pero fue borrada: el token sigue vigente hasta vencer.
              .orElseThrow(() ->
                  new RuleViolationException(ErrorCode.AUTH_TOKEN_EXPIRED, "Account was deleted"));
        });
  }

  /** Borra la huella de la cuenta: queda solo el `sub`, sin datos, para que no se re-cree. */
  public void markDeleted(String authSubject) {
    repository.markDeleted(authSubject);
    forget(authSubject);
  }
}
