// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.application;

import com.matias.body.domain.BodyPhaseData;
import com.matias.body.domain.WeightGoalData;
import java.time.Instant;
import java.util.UUID;

/** Puerto de escritura del peso meta y las fases corporales que llegan por sync. */
public interface BodySyncStore {

  /** Una sola meta por usuario: la fila usa el id del dueño. */
  void upsertGoal(UUID owner, Instant clientAt, WeightGoalData data);

  void deleteGoal(UUID owner, Instant clientAt);

  void upsertPhase(UUID owner, UUID id, Instant clientAt, BodyPhaseData data);

  void deletePhase(UUID owner, UUID id, Instant clientAt);
}
