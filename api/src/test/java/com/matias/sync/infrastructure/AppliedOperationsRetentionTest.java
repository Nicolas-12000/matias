// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.TestcontainersConfiguration;
import com.matias.shared.jobs.ScheduledJob;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * El registro de operaciones aplicadas solo sirve para no repetir un reintento reciente: las
 * operaciones ya son idempotentes por dato, así que pasado el plazo se borran y la tabla no crece
 * para siempre.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class AppliedOperationsRetentionTest {

  @Autowired JdbcClient jdbc;
  @Autowired List<ScheduledJob> jobs;

  @Test
  void dailyCleanupDropsOnlyOperationsOlderThanTheRetentionWindow() {
    UUID owner = UUID.randomUUID();
    UUID old = insert(owner, 120);
    UUID edge = insert(owner, 89);
    UUID fresh = insert(owner, 0);

    jobs.stream().filter(j -> j.name().equals("cleanup")).forEach(ScheduledJob::run);

    assertThat(remaining(owner)).containsExactlyInAnyOrder(edge, fresh).doesNotContain(old);
  }

  private UUID insert(UUID owner, int daysAgo) {
    UUID op = UUID.randomUUID();
    jdbc.sql(
            "INSERT INTO sync_applied_operations (owner_id, op_id, result, applied_at)"
                + " VALUES (:o, :op, 'APPLIED', now() - (:d * interval '1 day'))")
        .param("o", owner)
        .param("op", op)
        .param("d", daysAgo)
        .update();
    return op;
  }

  private List<UUID> remaining(UUID owner) {
    return jdbc.sql("SELECT op_id FROM sync_applied_operations WHERE owner_id = :o")
        .param("o", owner)
        .query(UUID.class)
        .list();
  }
}
