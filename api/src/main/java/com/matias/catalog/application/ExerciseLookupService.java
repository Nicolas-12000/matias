// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.application;

import com.matias.catalog.api.ExerciseLookup;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ExerciseLookupService implements ExerciseLookup {

  private final ExerciseRepository repository;

  ExerciseLookupService(ExerciseRepository repository) {
    this.repository = repository;
  }

  @Override
  @Transactional(readOnly = true)
  public Usage usageFor(UUID ownerId, UUID exerciseId) {
    return repository.usageFor(ownerId, exerciseId);
  }

  @Override
  @Transactional(readOnly = true)
  public java.util.Map<UUID, Label> labelsOf(java.util.Collection<UUID> exerciseIds) {
    return exerciseIds.isEmpty() ? java.util.Map.of() : repository.labelsOf(exerciseIds);
  }

  @Override
  @Transactional(readOnly = true)
  public java.util.Map<UUID, java.util.Set<com.matias.catalog.api.Muscle>> primaryMusclesOf(
      java.util.Collection<UUID> exerciseIds) {
    return exerciseIds.isEmpty() ? java.util.Map.of() : repository.primaryMusclesOf(exerciseIds);
  }
}
