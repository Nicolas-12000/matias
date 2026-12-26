// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.application;

import com.matias.training.domain.EquipmentProfileData;
import com.matias.training.domain.ExerciseSettingsData;
import com.matias.training.domain.GymData;
import com.matias.training.domain.PeriodData;
import com.matias.training.domain.SessionData;
import com.matias.training.domain.SetEntryData;
import java.time.Instant;
import java.util.UUID;

/** Puerto de escritura de las entidades de entrenamiento que llegan por sync. */
public interface TrainingSyncStore {

  void upsertSession(UUID owner, UUID id, Instant clientAt, SessionData data);

  void deleteSession(UUID owner, UUID id, Instant clientAt);

  boolean ownsSession(UUID owner, UUID sessionId);

  void upsertGym(UUID owner, UUID id, Instant clientAt, GymData data);

  void deleteGym(UUID owner, UUID id, Instant clientAt);

  boolean ownsGym(UUID owner, UUID gymId);

  void upsertProfile(UUID owner, UUID id, Instant clientAt, EquipmentProfileData data);

  void deleteProfile(UUID owner, UUID id, Instant clientAt);

  void upsertSetEntry(UUID owner, UUID id, Instant clientAt, SetEntryData data);

  void deleteSetEntry(UUID owner, UUID id, Instant clientAt);

  void upsertDeload(UUID owner, UUID id, Instant clientAt, PeriodData data);

  void deleteDeload(UUID owner, UUID id, Instant clientAt);

  void upsertPause(UUID owner, UUID id, Instant clientAt, PeriodData data);

  void deletePause(UUID owner, UUID id, Instant clientAt);

  void upsertSettings(UUID owner, UUID id, Instant clientAt, ExerciseSettingsData data);

  void deleteSettings(UUID owner, UUID id, Instant clientAt);
}
