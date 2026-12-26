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

  /** Guarda la versión de la política aceptada y la hora. Repetirlo deja el mismo resultado. */
  void acceptConsent(String authSubject, String version);

  /** True solo si la cuenta existe y el admin la desactivó. */
  boolean isDisabled(String authSubject);

  void setDisabled(String authSubject, boolean disabled);

  /** Cambia solo los campos que no son nulos. */
  void updateProfile(String authSubject, String displayName, String timeZone);

  /** Guarda la fecha de nacimiento, o la quita si es null. */
  void setBirthDate(String authSubject, java.time.LocalDate date);

  /** Marca la cuenta como borrada y limpia sus datos personales. */
  void markDeleted(String authSubject);
}
