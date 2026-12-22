// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.shared.jobs.ScheduledJob;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Limpieza diaria: códigos vencidos e intentos fallidos que ya no cuentan. */
@Component
class CleanupCoachingJob implements ScheduledJob {

  private static final String DELETE_CODES =
      "DELETE FROM coaching_invite_codes WHERE expires_at < now()";
  private static final String DELETE_FAILURES =
      "DELETE FROM coaching_failed_redeems WHERE failed_at < now() - interval '1 hour'";

  private final JdbcClient jdbc;

  CleanupCoachingJob(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public String name() {
    return "cleanup";
  }

  @Override
  public void run() {
    jdbc.sql(DELETE_CODES).update();
    jdbc.sql(DELETE_FAILURES).update();
  }
}
