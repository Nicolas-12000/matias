// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.routines.domain.RoutineCursor;
import com.matias.routines.domain.RoutineDetail;
import com.matias.routines.domain.RoutineSummary;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de persistencia de rutinas. */
public interface RoutineRepository {

  /** Rutinas públicas, más recientes primero, después del cursor (o desde el inicio si es null). */
  List<RoutineSummary> findPublicPage(RoutineCursor after, int limit);

  Optional<RoutineDetail> findPublic(UUID id);

  /** Guarda una copia privada e inactiva para el dueño, con ids nuevos. Devuelve lo guardado. */
  RoutineDetail insertCopy(UUID ownerId, UUID copiedFromId, RoutineDetail routine);

  /** Pasa la rutina a privada. {@code false} si no existe. Si ya era privada no cambia nada. */
  boolean unpublish(UUID routineId);
}
