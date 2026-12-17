// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.routines.domain.RoutineData;
import com.matias.routines.domain.RoutineDayData;
import com.matias.routines.domain.RoutineExerciseData;
import java.time.Instant;
import java.util.UUID;

/** Puerto de escritura de las rutinas propias que llegan por sync. */
public interface RoutineSyncStore {

  void upsertRoutine(UUID owner, UUID id, Instant clientAt, RoutineData data);

  void deleteRoutine(UUID owner, UUID id, Instant clientAt);

  boolean ownsRoutine(UUID owner, UUID routineId);

  void upsertDay(UUID owner, UUID id, Instant clientAt, RoutineDayData data);

  void deleteDay(UUID owner, UUID id, Instant clientAt);

  boolean ownsDay(UUID owner, UUID dayId);

  void upsertExercise(UUID owner, UUID id, Instant clientAt, RoutineExerciseData data);

  void deleteExercise(UUID owner, UUID id, Instant clientAt);

  /**
   * True si el ejercicio ya está en esa fila (un archivado sigue permitido en lo que ya existía).
   */
  boolean hasExercise(UUID owner, UUID id);
}
