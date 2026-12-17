// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.DayKind;
import java.util.List;

/** Día de la semana (lunes = 1) de una rutina. */
public record RoutineDay(
    int dayOfWeek, DayKind kind, String title, List<RoutineExercise> exercises) {}
