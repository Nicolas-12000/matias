// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.application;

import com.matias.catalog.api.ExerciseLookup;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.persistence.CheckedOnce;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.api.SyncPayloads;
import com.matias.training.domain.EquipmentProfileData;
import com.matias.training.domain.ExerciseSettingsData;
import com.matias.training.domain.GymData;
import com.matias.training.domain.PeriodData;
import com.matias.training.domain.SessionData;
import com.matias.training.domain.SetEntryData;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Entidades de sync de entrenamiento: sesiones, series, descargas, pausas y ajustes. */
@Service
class TrainingSync implements SyncOperationHandler {

  private final TrainingSyncStore store;

  private final ExerciseLookup exercises;

  private final SyncPayloads payloads;

  TrainingSync(TrainingSyncStore store, ExerciseLookup exercises, SyncPayloads payloads) {
    this.store = store;
    this.exercises = exercises;
    this.payloads = payloads;
  }

  @Override
  public Set<String> entities() {
    return Set.of(
        "workoutSession",
        "setEntry",
        "deloadPeriod",
        "pausePeriod",
        "exerciseSettings",
        "gym",
        "equipmentProfile");
  }

  @Override
  public void apply(UUID owner, SyncOperation op) {
    boolean delete = op.action() == SyncAction.DELETE;
    UUID id = op.entityId();
    switch (op.entity()) {
      case "workoutSession" -> {
        if (delete) {
          store.deleteSession(owner, id, op.clientUpdatedAt());
        } else {
          SessionData data = payloads.read(op, SessionData.class);
          data.validate();
          if (data.gymId() != null) {
            requireOwnGym(owner, data.gymId());
          }
          store.upsertSession(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "setEntry" -> {
        if (delete) {
          store.deleteSetEntry(owner, id, op.clientUpdatedAt());
        } else {
          SetEntryData data = payloads.read(op, SetEntryData.class);
          data.validate();
          requireOwnSession(owner, data.sessionId());
          requireExercise(owner, data.exerciseId());
          store.upsertSetEntry(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "gym" -> {
        if (delete) {
          store.deleteGym(owner, id, op.clientUpdatedAt());
        } else {
          GymData data = payloads.read(op, GymData.class);
          data.validate();
          store.upsertGym(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "equipmentProfile" -> {
        if (delete) {
          store.deleteProfile(owner, id, op.clientUpdatedAt());
        } else {
          EquipmentProfileData data = payloads.read(op, EquipmentProfileData.class);
          data.validate();
          requireOwnGym(owner, data.gymId());
          store.upsertProfile(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "deloadPeriod" -> {
        if (delete) {
          store.deleteDeload(owner, id, op.clientUpdatedAt());
        } else {
          PeriodData data = payloads.read(op, PeriodData.class);
          data.validateDeload();
          store.upsertDeload(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "pausePeriod" -> {
        if (delete) {
          store.deletePause(owner, id, op.clientUpdatedAt());
        } else {
          PeriodData data = payloads.read(op, PeriodData.class);
          data.validatePause();
          store.upsertPause(owner, id, op.clientUpdatedAt(), data);
        }
      }
      case "exerciseSettings" -> {
        if (delete) {
          store.deleteSettings(owner, id, op.clientUpdatedAt());
        } else {
          ExerciseSettingsData data = payloads.read(op, ExerciseSettingsData.class);
          data.validate();
          requireExercise(owner, data.exerciseId());
          if (data.gymId() != null) {
            requireOwnGym(owner, data.gymId());
          }
          store.upsertSettings(owner, id, op.clientUpdatedAt(), data);
        }
      }
      default -> throw new IllegalStateException("Unhandled entity " + op.entity());
    }
  }

  private void requireOwnGym(UUID owner, UUID gymId) {
    if (!store.ownsGym(owner, gymId)) {
      throw new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "Gym " + gymId + " is not yours");
    }
  }

  private void requireOwnSession(UUID owner, UUID sessionId) {
    if (!CheckedOnce.check(sessionId, () -> store.ownsSession(owner, sessionId))) {
      throw new NotFoundException(
          ErrorCode.RESOURCE_NOT_FOUND, "Session " + sessionId + " is not yours");
    }
  }

  // El historial puede usar un ejercicio global archivado; lo que no existe o es ajeno se rechaza.
  private void requireExercise(UUID owner, UUID exerciseId) {
    if (!CheckedOnce.check(
        exerciseId,
        () -> exercises.usageFor(owner, exerciseId) != ExerciseLookup.Usage.UNAVAILABLE)) {
      throw new NotFoundException(
          ErrorCode.RESOURCE_NOT_FOUND, "Exercise " + exerciseId + " is unavailable");
    }
  }
}
