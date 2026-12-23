// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.infrastructure;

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

/** Cambios de body para el pull: una sola consulta por petición, cada rama usa su índice. */
@Component
public class JdbcBodyChangeSource implements SyncChangeSource {

  public static final String CHANGES =
      """
      SELECT * FROM (
          (SELECT 'bodyWeightEntry' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('localDate', t.local_date, 'weightKg', t.weight_kg) AS data
           FROM body_entries t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'weightGoal' AS entity, owner_id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('targetKg', t.target_kg) AS data
           FROM body_goals t
           WHERE owner_id = :owner AND (updated_at, owner_id) > (:ts, :id)
           ORDER BY updated_at, owner_id LIMIT :limit)
          UNION ALL
          (SELECT 'bodyPhase' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('phase', t.phase, 'startedOn', t.started_on, 'endedOn', t.ended_on) AS data
           FROM body_phases t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'profileSettings' AS entity, owner_id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('sex', t.sex, 'level', t.level, 'trainingSince', t.training_since, 'warmups', t.warmups, 'cutKg', t.cut_kg, 'maintainKg', t.maintain_kg, 'bulkFromKg', t.bulk_from_kg, 'bulkToKg', t.bulk_to_kg) AS data
           FROM body_profile_settings t
           WHERE owner_id = :owner AND (updated_at, owner_id) > (:ts, :id)
           ORDER BY updated_at, owner_id LIMIT :limit)
      ) u ORDER BY updated_at, id LIMIT :limit
      """;

  public static final String COUNTS =
      """
          SELECT 'bodyWeightEntry' AS entity, count(*) AS total FROM body_entries WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'weightGoal' AS entity, count(*) AS total FROM body_goals WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'bodyPhase' AS entity, count(*) AS total FROM body_phases WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'profileSettings' AS entity, count(*) AS total FROM body_profile_settings WHERE owner_id = :owner AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcBodyChangeSource(JdbcClient jdbc) {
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
