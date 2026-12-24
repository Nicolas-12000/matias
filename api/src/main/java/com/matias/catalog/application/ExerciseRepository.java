// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.application;

import com.matias.catalog.api.ExerciseLookup;
import com.matias.catalog.domain.Exercise;
import com.matias.catalog.domain.ExerciseDraft;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Puerto de persistencia del catálogo. */
public interface ExerciseRepository {

  Exercise insertGlobal(UUID id, ExerciseDraft draft);

  Optional<Exercise> findGlobal(UUID id);

  void update(UUID id, ExerciseDraft draft);

  /**
   * Marca archivado si aún no lo está. Devuelve false si no existe un ejercicio global con ese id.
   */
  boolean archiveGlobal(UUID id);

  /** Clona los ejercicios PERSONAL de la lista al nuevo dueño. Devuelve id original -> id clon. */
  Map<UUID, UUID> clonePersonal(UUID newOwnerId, Collection<UUID> exerciseIds);

  ExerciseLookup.Usage usageFor(UUID ownerId, UUID exerciseId);

  Map<UUID, ExerciseLookup.Label> labelsOf(Collection<UUID> exerciseIds);

  Map<UUID, java.util.Set<com.matias.catalog.api.Muscle>> primaryMusclesOf(
      Collection<UUID> exerciseIds);

  /** Crea o actualiza un ejercicio PERSONAL del dueño. Gana el clientUpdatedAt más reciente. */
  void upsertPersonal(UUID ownerId, UUID id, Instant clientUpdatedAt, ExerciseDraft draft);

  void deletePersonal(UUID ownerId, UUID id, Instant clientUpdatedAt);
}
