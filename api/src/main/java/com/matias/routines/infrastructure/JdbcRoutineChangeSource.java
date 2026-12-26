// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncChangeRows;
import com.matias.sync.api.SyncChangeSource;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Cambios de routines para el pull: una sola consulta por petición, cada rama usa su índice. */
@Component
public class JdbcRoutineChangeSource implements SyncChangeSource {

  static final String ROUTINE_ROWS =
      """
      SELECT 'routine' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('name', t.name, 'visibility', t.visibility, 'copiedFromId', t.copied_from_id, 'isActive', t.is_active, 'startedOn', t.started_on) AS data
      FROM routines t
      """;
  static final String DAY_ROWS =
      """
      SELECT 'routineDay' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('routineId', t.routine_id, 'dayOfWeek', t.day_of_week, 'kind', t.kind, 'title', t.title) AS data
      FROM routines_days t
      """;
  static final String EXERCISE_ROWS =
      """
      SELECT 'routineExercise' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('routineDayId', t.routine_day_id, 'exerciseId', t.exercise_id, 'position', t.position, 'sets', t.sets, 'repMin', t.rep_min, 'repMax', t.rep_max, 'setScheme', t.set_scheme, 'backoffPercent', t.backoff_percent, 'warmupEnabled', t.warmup_enabled, 'warmupSets', t.warmup_sets, 'note', t.note, 'restSeconds', t.rest_seconds) AS data
      FROM routines_exercises t
      """;
  private static final String PAGE =
      """
      WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
      ORDER BY updated_at, id LIMIT :limit)
      """;

  public static final String CHANGES =
      "SELECT * FROM (("
          + ROUTINE_ROWS
          + PAGE
          + "UNION ALL ("
          + DAY_ROWS
          + PAGE
          + "UNION ALL ("
          + EXERCISE_ROWS
          + PAGE
          + ") u ORDER BY updated_at, id LIMIT :limit";

  public static final String COUNTS =
      """
          SELECT 'routine' AS entity, count(*) AS total FROM routines WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'routineDay' AS entity, count(*) AS total FROM routines_days WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'routineExercise' AS entity, count(*) AS total FROM routines_exercises WHERE owner_id = :owner AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcRoutineChangeSource(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<SyncChange> changesSince(
      UUID ownerId, Instant afterUpdatedAt, UUID afterId, int limit) {
    return jdbc.sql(CHANGES)
        .param("owner", ownerId)
        .param("ts", OffsetDateTime.ofInstant(afterUpdatedAt, ZoneOffset.UTC))
        .param("id", afterId)
        .param("limit", limit)
        .query(SyncChangeRows.MAPPER)
        .list();
  }

  @Override
  public Map<String, Long> countsFor(UUID ownerId) {
    Map<String, Long> counts = new HashMap<>();
    jdbc.sql(COUNTS)
        .param("owner", ownerId)
        .query((rs, row) -> counts.put(rs.getString("entity"), rs.getLong("total")))
        .list();
    return counts;
  }
}
