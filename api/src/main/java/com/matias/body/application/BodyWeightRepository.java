// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.application;

import com.matias.body.domain.BodyWeightReading;
import java.time.Instant;
import java.util.UUID;

/** Puerto de persistencia del peso corporal diario. */
public interface BodyWeightRepository {

  /**
   * Guarda o actualiza. La llave natural es (dueño, día): un segundo registro del mismo día
   * actualiza el primero. Una escritura más vieja que la guardada se ignora. Devuelve false si el
   * id existe y es de otro dueño.
   */
  boolean upsert(UUID ownerId, UUID id, BodyWeightReading reading, Instant clientUpdatedAt);

  /** Marca borrado (tombstone). Si no existe o ya está borrado, no hace nada. */
  void delete(UUID ownerId, UUID id, Instant clientUpdatedAt);
}
