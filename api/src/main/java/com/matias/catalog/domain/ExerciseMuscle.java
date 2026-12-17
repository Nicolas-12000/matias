// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.domain;

import com.matias.catalog.api.Muscle;
import com.matias.catalog.api.MuscleRole;

public record ExerciseMuscle(Muscle muscle, MuscleRole role) {
}
