// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Cada módulo con datos sincronizables aporta una fuente. El sync no lee tablas ajenas (AGENTS.md
 * §1.9): pide a cada módulo sus cambios y los junta.
 */
public interface SyncChangeSource {

  /**
   * Hasta {@code limit} cambios con (updated_at, id) mayor que el cursor, ordenados por ese par.
   * Incluye los tombstones.
   */
  List<SyncChange> changesSince(UUID ownerId, Instant afterUpdatedAt, UUID afterId, int limit);

  /** Filas vivas del dueño por nombre de entidad, para la pantalla de diagnóstico. */
  Map<String, Long> countsFor(UUID ownerId);
}
