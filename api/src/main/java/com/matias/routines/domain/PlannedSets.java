// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import java.util.UUID;

/** Un ejercicio de un día de entreno. Un día sin ejercicios da una fila con exerciseId null. */
public record PlannedSets(
    UUID routineId, int dayOfWeek, String dayTitle, UUID exerciseId, int sets) {}
