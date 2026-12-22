// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.routines.api.RoutineRows;
import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncChangeRows;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class JdbcRoutineRows implements RoutineRows {

  private static final String LIVE =
      """
      WHERE owner_id = :owner AND id = ANY(CAST(:ids AS uuid[])) AND deleted_at IS NULL
      """;
  private static final String FIND =
      JdbcRoutineChangeSource.ROUTINE_ROWS
          + LIVE
          + "UNION ALL "
          + JdbcRoutineChangeSource.DAY_ROWS
          + LIVE
          + "UNION ALL "
          + JdbcRoutineChangeSource.EXERCISE_ROWS
          + LIVE;

  private final JdbcClient jdbc;

  JdbcRoutineRows(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<SyncChange> live(UUID ownerId, Collection<UUID> ids) {
    return jdbc.sql(FIND)
        .param("owner", ownerId)
        .param("ids", ids.stream().map(UUID::toString).toArray(String[]::new))
        .query(SyncChangeRows.MAPPER)
        .list();
  }
}
