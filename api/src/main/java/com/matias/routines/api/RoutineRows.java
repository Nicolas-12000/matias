// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.api;

import com.matias.sync.api.SyncChange;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

/** Cómo están ahora unas filas de la rutina de una persona, con los mismos campos del pull. */
public interface RoutineRows {

  /** Solo las que existen y no están borradas, en una consulta. */
  List<SyncChange> live(UUID ownerId, Collection<UUID> ids);
}
