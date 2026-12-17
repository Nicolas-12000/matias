// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.domain;

import com.matias.catalog.api.ExerciseScope;
import java.time.Instant;
import java.util.UUID;

public record Exercise(UUID id, ExerciseScope scope, ExerciseDraft data, Instant archivedAt) {

  public boolean archived() {
    return archivedAt != null;
  }
}
