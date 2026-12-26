// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.catalog.api.ExerciseLookup;
import com.matias.routines.domain.RoutineDetail;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GetPublicRoutine {

  private final RoutineRepository repository;

  private final ExerciseLookup exercises;

  GetPublicRoutine(RoutineRepository repository, ExerciseLookup exercises) {
    this.repository = repository;
    this.exercises = exercises;
  }

  /**
   * Con el nombre y la medida de cada ejercicio: los propios del autor no están en el catálogo de
   * quien mira.
   */
  public record Labeled(RoutineDetail routine, Map<UUID, ExerciseLookup.Label> labels) {}

  @Transactional(readOnly = true)
  public Labeled execute(UUID id) {
    RoutineDetail routine = repository.findPublic(id).orElseThrow(() -> notFound(id));
    return new Labeled(routine, exercises.labelsOf(routine.exerciseIds()));
  }

  static NotFoundException notFound(UUID id) {
    return new NotFoundException(
        ErrorCode.ROUTINE_NOT_FOUND, "Routine " + id + " is not public or does not exist");
  }
}
