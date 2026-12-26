// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import java.util.UUID;

/** Ejercicio dentro de un día de rutina. */
public record RoutineExercise(
    UUID exerciseId,
    int position,
    RoutineExercisePlan plan,
    boolean warmupEnabled,
    Integer warmupSets,
    String note,
    Integer restSeconds) {}
