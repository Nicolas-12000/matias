// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.infrastructure;

import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncChangeRows;
import com.matias.sync.api.SyncChangeSource;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Cambios del catálogo para el pull: los ejercicios propios y los globales (AGENTS.md §7). Los
 * músculos viajan dentro del ejercicio, sin consulta por fila.
 */
@Component
public class JdbcCatalogChangeSource implements SyncChangeSource {

  public static final String CHANGES =
      """
      SELECT CASE t.scope WHEN 'GLOBAL' THEN 'globalExercise' ELSE 'personalExercise' END AS entity,
             t.id, t.updated_at, t.deleted_at IS NOT NULL AS deleted,
             jsonb_build_object('scope', t.scope, 'name', t.name, 'equipmentType', t.equipment_type, 'measure', t.measure, 'loadDirection', t.load_direction, 'laterality', t.laterality, 'bodyweightFactor', t.bodyweight_factor, 'defaultIncrement', t.default_increment, 'archivedAt', t.archived_at, 'muscles', COALESCE(
                 (SELECT jsonb_agg(jsonb_build_object('muscle', m.muscle, 'role', m.role))
                  FROM catalog_exercise_muscles m WHERE m.exercise_id = t.id), '[]'::jsonb)) AS data
      FROM catalog_exercises t
      WHERE (t.owner_id = :owner OR t.owner_id IS NULL) AND (t.updated_at, t.id) > (:ts, :id)
      ORDER BY t.updated_at, t.id LIMIT :limit
      """;

  public static final String COUNTS =
      "SELECT count(*) FROM catalog_exercises WHERE owner_id = :owner AND deleted_at IS NULL";

  private final JdbcClient jdbc;

  JdbcCatalogChangeSource(JdbcClient jdbc) {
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
    return Map.of(
        "personalExercise", jdbc.sql(COUNTS).param("owner", ownerId).query(Long.class).single());
  }
}
