// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.shared.jobs.ScheduledJob;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Limpieza diaria: Las llaves de idempotencia duran 24 h (AGENTS.md §7). */
@Component
class CleanupIdempotencyKeysJob implements ScheduledJob {

  private static final String DELETE_EXPIRED =
      "DELETE FROM sync_idempotency_keys WHERE expires_at < now()";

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
  }
}
