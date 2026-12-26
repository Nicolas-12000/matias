// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.api;

import java.util.UUID;

/** Pregunta al catálogo si un usuario puede usar un ejercicio (global, o personal suyo). */
public interface ExerciseLookup {

  enum Usage {
    USABLE,
    /** Global archivado: se conserva en el historial pero no se agrega a rutinas nuevas. */
    ARCHIVED,
    /** No existe, está borrado o es personal de otro usuario. */
    UNAVAILABLE
  }

  Usage usageFor(UUID ownerId, UUID exerciseId);

  /** Cómo se muestra un ejercicio: su nombre y si se cuenta en repeticiones o en segundos. */
  record Label(String name, Measure measure) {}

  /** Para mostrar un plan ajeno ya autorizado (una rutina pública). */
  java.util.Map<UUID, Label> labelsOf(java.util.Collection<UUID> exerciseIds);

  /** Músculos principales de cada ejercicio, con la misma condición que {@link #labelsOf}. */
  java.util.Map<UUID, java.util.Set<Muscle>> primaryMusclesOf(
      java.util.Collection<UUID> exerciseIds);
}
