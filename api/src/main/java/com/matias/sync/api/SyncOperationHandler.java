// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.util.Set;
import java.util.UUID;

/**
 * Cada módulo registra uno por entidad sincronizable. Agregar una entidad es agregar un manejador,
 * no un endpoint (AGENTS.md §4).
 */
public interface SyncOperationHandler {

  /** Nombres de entidad que atiende (por ejemplo "bodyWeightEntry"). */
  Set<String> entities();

  /**
   * Aplica la operación para el dueño. Debe validar antes de escribir y lanzar una {@code
   * MatiasException} si la rechaza. Gana el {@code clientUpdatedAt} más reciente: una operación más
   * vieja que lo guardado se ignora sin error.
   */
  void apply(UUID ownerId, SyncOperation operation);
}
