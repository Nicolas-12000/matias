// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.shared.account.Batches;
import com.matias.shared.jobs.ScheduledJob;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Limpieza diaria: las llaves de idempotencia duran 24 h (AGENTS.md §7) y el registro de
 * operaciones aplicadas solo evita repetir reintentos recientes. Las operaciones ya son
 * idempotentes por dato (último {@code clientUpdatedAt} gana), así que un reintento posterior al
 * plazo da el mismo resultado.
 */
@Component
class CleanupIdempotencyKeysJob implements ScheduledJob {

  private static final String DELETE_EXPIRED =
      "DELETE FROM sync_idempotency_keys WHERE expires_at < now()";

  private static final String DELETE_OLD_OPERATIONS =
      "DELETE FROM sync_applied_operations WHERE (owner_id, op_id) IN"
          + " (SELECT owner_id, op_id FROM sync_applied_operations"
          + " WHERE applied_at < now() - (:days * interval '1 day') LIMIT :batch)";

  // shortcut: plazo fijo, se vuelve configurable si los datos de uso muestran que hace falta.
  static final int OPERATIONS_RETENTION_DAYS = 90;

  private final JdbcClient jdbc;

  CleanupIdempotencyKeysJob(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public String name() {
    return "cleanup";
  }

  @Override
  public void run() {
    jdbc.sql(DELETE_EXPIRED).update();
    Batches.delete(jdbc.sql(DELETE_OLD_OPERATIONS).param("days", OPERATIONS_RETENTION_DAYS));
  }
}
