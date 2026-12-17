// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.application;

import com.matias.catalog.api.PersonalExerciseCloning;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ExerciseCloning implements PersonalExerciseCloning {

  private final ExerciseRepository repository;

  ExerciseCloning(ExerciseRepository repository) {
    this.repository = repository;
  }

  @Override
  @Transactional
  public Map<UUID, UUID> cloneFor(UUID newOwnerId, Collection<UUID> exerciseIds) {
    return repository.clonePersonal(newOwnerId, exerciseIds);
  }
}
