// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.shared.jobs.ScheduledJob;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Limpieza diaria: Las expulsiones por ráfaga siempre vencen (AGENTS.md §10.3). */
@Component
class CleanupBlocksJob implements ScheduledJob {

  private static final String DELETE_EXPIRED =
      "DELETE FROM security_blocks WHERE blocked_until < now()";

  private final JdbcClient jdbc;

  CleanupBlocksJob(JdbcClient jdbc) {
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
