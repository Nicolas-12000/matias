// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.catalog.api.PersonalExerciseCloning;
import com.matias.routines.domain.RoutineDetail;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Copia una rutina pública como rutina privada independiente del que llama. */
@Service
public class CopyPublicRoutine {

  private final RoutineRepository repository;

  private final PersonalExerciseCloning exerciseCloning;

  CopyPublicRoutine(RoutineRepository repository, PersonalExerciseCloning exerciseCloning) {
    this.repository = repository;
    this.exerciseCloning = exerciseCloning;
  }

  @Transactional
  public RoutineDetail execute(UUID ownerId, UUID routineId) {
    RoutineDetail source =
        repository.findPublic(routineId).orElseThrow(() -> GetPublicRoutine.notFound(routineId));
    var clones = exerciseCloning.cloneFor(ownerId, source.exerciseIds());
    return repository.insertCopy(ownerId, routineId, source.remapExercises(clones));
  }
}
