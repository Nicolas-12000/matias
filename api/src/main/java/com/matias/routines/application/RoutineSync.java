// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.catalog.api.ExerciseLookup;
import com.matias.routines.domain.RoutineData;
import com.matias.routines.domain.RoutineDayData;
import com.matias.routines.domain.RoutineExerciseData;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.api.SyncPayloads;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Entidades de sync de rutinas propias: routine, routineDay y routineExercise. */
@Service
class RoutineSync implements SyncOperationHandler {

  private final RoutineSyncStore store;

  private final ExerciseLookup exercises;

  private final SyncPayloads payloads;

  RoutineSync(RoutineSyncStore store, ExerciseLookup exercises, SyncPayloads payloads) {
    this.store = store;
    this.exercises = exercises;
    this.payloads = payloads;
  }

  @Override
  public Set<String> entities() {
    return Set.of("routine", "routineDay", "routineExercise");
  }

  @Override
  public void apply(UUID owner, SyncOperation op) {
    boolean delete = op.action() == SyncAction.DELETE;
    UUID id = op.entityId();
    switch (op.entity()) {
      case "routine" -> {
        if (delete) {
          store.deleteRoutine(owner, id, op.clientUpdatedAt());
        } else {
          RoutineData data = payloads.read(op, RoutineData.class);
          data.validate();
          store.upsertRoutine(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "routineDay" -> {
        if (delete) {
          store.deleteDay(owner, id, op.clientUpdatedAt());
        } else {
          RoutineDayData data = payloads.read(op, RoutineDayData.class);
          data.validate();
          if (!store.ownsRoutine(owner, data.routineId())) {
            throw notYours("Routine", data.routineId());
          }
          store.upsertDay(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "routineExercise" -> {
        if (delete) {
          store.deleteExercise(owner, id, op.clientUpdatedAt());
        } else {
          RoutineExerciseData data = payloads.read(op, RoutineExerciseData.class);
          data.validate();
          if (!store.ownsDay(owner, data.routineDayId())) {
            throw notYours("Routine day", data.routineDayId());
          }
          requireExercise(owner, id, data.exerciseId());
          store.upsertExercise(owner, id, op.clientUpdatedAt(), data);
        }
      }
      default -> throw new IllegalStateException("Unhandled entity " + op.entity());
    }
  }

  private void requireExercise(UUID owner, UUID rowId, UUID exerciseId) {
    switch (exercises.usageFor(owner, exerciseId)) {
      case UNAVAILABLE -> throw notYours("Exercise", exerciseId);
      // Un archivado no entra a rutinas nuevas, pero la fila que ya lo tiene se puede seguir
      // editando.
      case ARCHIVED -> {
        if (!store.hasExercise(owner, rowId)) {
          throw new RuleViolationException(
              ErrorCode.CATALOG_EXERCISE_ARCHIVED, "Exercise is archived");
        }
      }
      case USABLE -> {}
    }
  }

  private static NotFoundException notYours(String what, UUID id) {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, what + " " + id + " is unavailable");
  }
}
