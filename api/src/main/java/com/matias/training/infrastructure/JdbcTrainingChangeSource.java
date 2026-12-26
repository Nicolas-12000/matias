// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.infrastructure;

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

/** Cambios de training para el pull: una sola consulta por petición, cada rama usa su índice. */
@Component
public class JdbcTrainingChangeSource implements SyncChangeSource {

  public static final String CHANGES =
      """
      SELECT * FROM (
          (SELECT 'workoutSession' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('routineDayId', t.routine_day_id, 'localDate', t.local_date, 'startedAt', t.started_at, 'finishedAt', t.finished_at, 'gymId', t.gym_id, 'status', t.status, 'incompleteReason', t.incomplete_reason) AS data
           FROM training_sessions t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'setEntry' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('sessionId', t.session_id, 'exerciseId', t.exercise_id, 'setNumber', t.set_number, 'side', t.side, 'weight', t.weight, 'unit', t.unit, 'reps', t.reps, 'durationSeconds', t.duration_seconds, 'performedAt', t.performed_at, 'isWarmup', t.is_warmup) AS data
           FROM training_set_entries t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'deloadPeriod' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('startsOn', t.starts_on, 'endsOn', t.ends_on) AS data
           FROM training_deload_periods t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'pausePeriod' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('startsOn', t.starts_on, 'endsOn', t.ends_on, 'reason', t.reason) AS data
           FROM training_pause_periods t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'exerciseSettings' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('exerciseId', t.exercise_id, 'gymId', t.gym_id, 'unit', t.unit, 'increment', t.increment, 'barWeight', t.bar_weight) AS data
           FROM training_exercise_settings t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'gym' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('name', t.name, 'unit', t.unit, 'isDefault', t.is_default) AS data
           FROM training_gyms t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
          UNION ALL
          (SELECT 'equipmentProfile' AS entity, id AS id, updated_at, deleted_at IS NOT NULL AS deleted, jsonb_build_object('gymId', t.gym_id, 'equipmentType', t.equipment_type, 'unit', t.unit, 'barWeight', t.bar_weight, 'bars', COALESCE((SELECT jsonb_agg(v.value ORDER BY v.value) FROM training_equipment_profile_values v WHERE v.profile_id = t.id AND v.kind = 'BAR'), '[]'::jsonb), 'plates', COALESCE((SELECT jsonb_agg(v.value ORDER BY v.value) FROM training_equipment_profile_values v WHERE v.profile_id = t.id AND v.kind = 'PLATE'), '[]'::jsonb), 'rack', COALESCE((SELECT jsonb_agg(v.value ORDER BY v.value) FROM training_equipment_profile_values v WHERE v.profile_id = t.id AND v.kind = 'RACK'), '[]'::jsonb), 'addedLoads', COALESCE((SELECT jsonb_agg(v.value ORDER BY v.value) FROM training_equipment_profile_values v WHERE v.profile_id = t.id AND v.kind = 'ADDED_LOAD'), '[]'::jsonb)) AS data
           FROM training_equipment_profiles t
           WHERE owner_id = :owner AND (updated_at, id) > (:ts, :id)
           ORDER BY updated_at, id LIMIT :limit)
      ) u ORDER BY updated_at, id LIMIT :limit
      """;

  public static final String COUNTS =
      """
          SELECT 'workoutSession' AS entity, count(*) AS total FROM training_sessions WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'setEntry' AS entity, count(*) AS total FROM training_set_entries WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'deloadPeriod' AS entity, count(*) AS total FROM training_deload_periods WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'pausePeriod' AS entity, count(*) AS total FROM training_pause_periods WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'exerciseSettings' AS entity, count(*) AS total FROM training_exercise_settings WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'gym' AS entity, count(*) AS total FROM training_gyms WHERE owner_id = :owner AND deleted_at IS NULL
          UNION ALL
          SELECT 'equipmentProfile' AS entity, count(*) AS total FROM training_equipment_profiles WHERE owner_id = :owner AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcTrainingChangeSource(JdbcClient jdbc) {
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
