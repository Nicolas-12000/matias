// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/** Clona ejercicios PERSONAL a otro dueño. Lo usa la copia de rutinas públicas (AGENTS.md §5). */
public interface PersonalExerciseCloning {

  /**
   * Devuelve id original -> id del clon, solo para los ejercicios PERSONAL. Los GLOBAL no aparecen:
   * quien llama los conserva tal cual.
   */
  Map<UUID, UUID> cloneFor(UUID newOwnerId, Collection<UUID> exerciseIds);
}
