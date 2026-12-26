// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.routines.application.RoutineSyncStore;
import com.matias.routines.domain.RoutineData;
import com.matias.routines.domain.RoutineDayData;
import com.matias.routines.domain.RoutineExerciseData;
import com.matias.shared.persistence.OwnedRows;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcRoutineSyncStore implements RoutineSyncStore {

  static final String ROUTINE_UPDATE =
      """
      UPDATE routines
      SET name = :name, visibility = :visibility, is_active = :isActive, started_on = :startedOn, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String ROUTINE_OWNER = "SELECT owner_id FROM routines WHERE id = :id";
  static final String ROUTINE_INSERT =
      """
      INSERT INTO routines (id, owner_id, name, visibility, is_active, started_on, client_updated_at)
      VALUES (:id, :owner, :name, :visibility, :isActive, :startedOn, :clientAt)
      """;
  static final String ROUTINE_DELETE =
      """
      UPDATE routines SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  // Una sola rutina activa por persona: gana la que se activó después, llegue en el orden que
  // llegue.
  static final String ROUTINE_DEACTIVATE_OLDER =
      """
      UPDATE routines SET is_active = false, updated_at = now(), client_updated_at = :clientAt
      WHERE owner_id = :owner AND id <> :id AND is_active AND deleted_at IS NULL
        AND client_updated_at <= :clientAt
      """;
  static final String ROUTINE_YIELD_TO_NEWER =
      """
      UPDATE routines SET is_active = false, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND EXISTS (
          SELECT 1 FROM routines o WHERE o.owner_id = :owner AND o.id <> :id AND o.is_active
              AND o.deleted_at IS NULL AND o.client_updated_at > :clientAt)
      """;
  static final String ROUTINE_OWNED =
      "SELECT count(*) FROM routines WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  static final String DAY_UPDATE =
      """
      UPDATE routines_days
      SET day_of_week = :dayOfWeek, kind = :kind, title = :title, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String DAY_OWNER = "SELECT owner_id FROM routines_days WHERE id = :id";
  static final String DAY_INSERT =
      """
      INSERT INTO routines_days (id, owner_id, routine_id, day_of_week, kind, title, client_updated_at)
      VALUES (:id, :owner, :routineId, :dayOfWeek, :kind, :title, :clientAt)
      """;
  static final String DAY_DELETE =
      """
      UPDATE routines_days SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String DAY_OWNED =
      "SELECT count(*) FROM routines_days WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  static final String EXERCISE_UPDATE =
      """
      UPDATE routines_exercises
      SET exercise_id = :exerciseId, position = :position, sets = :sets, rep_min = :repMin,
          rep_max = :repMax, set_scheme = :setScheme, backoff_percent = :backoffPercent,
          warmup_enabled = :warmupEnabled, warmup_sets = :warmupSets, note = :note, rest_seconds = :restSeconds,
          deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String EXERCISE_OWNER = "SELECT owner_id FROM routines_exercises WHERE id = :id";
  static final String EXERCISE_INSERT =
      """
      INSERT INTO routines_exercises (id, owner_id, routine_day_id, exercise_id, position, sets, rep_min,
          rep_max, set_scheme, backoff_percent, warmup_enabled, warmup_sets, note, rest_seconds,
          client_updated_at)
      VALUES (:id, :owner, :routineDayId, :exerciseId, :position, :sets, :repMin, :repMax, :setScheme,
          :backoffPercent, :warmupEnabled, :warmupSets, :note, :restSeconds, :clientAt)
      """;
  static final String EXERCISE_DELETE =
      """
      UPDATE routines_exercises SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String EXERCISE_OWNED =
      "SELECT count(*) FROM routines_exercises WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  private final OwnedRows rows;

  private final JdbcClient jdbc;

  JdbcRoutineSyncStore(OwnedRows rows, JdbcClient jdbc) {
    this.rows = rows;
    this.jdbc = jdbc;
  }

  private boolean exists(String sql, UUID owner, UUID id) {
    return jdbc.sql(sql).param("id", id).param("owner", owner).query(Long.class).single() > 0;
  }

  @Override
  public void upsertRoutine(UUID owner, UUID id, Instant clientAt, RoutineData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("name", d.name());
    f.put("visibility", d.visibility().name());
    f.put("isActive", d.isActive());
    f.put("startedOn", d.startedOn());
    var outcome =
        rows.upsert(ROUTINE_UPDATE, ROUTINE_OWNER, ROUTINE_INSERT, owner, id, clientAt, f);
    if (outcome == OwnedRows.Outcome.WRITTEN && d.isActive()) {
      var at = java.sql.Timestamp.from(clientAt);
      for (String sql : new String[] {ROUTINE_DEACTIVATE_OLDER, ROUTINE_YIELD_TO_NEWER}) {
        jdbc.sql(sql).param("owner", owner).param("id", id).param("clientAt", at).update();
      }
    }
  }

  @Override
  public void deleteRoutine(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(ROUTINE_DELETE, owner, id, clientAt);
  }

  @Override
  public boolean ownsRoutine(UUID owner, UUID routineId) {
    return exists(ROUTINE_OWNED, owner, routineId);
  }

  @Override
  public void upsertDay(UUID owner, UUID id, Instant clientAt, RoutineDayData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("routineId", d.routineId());
    f.put("dayOfWeek", d.dayOfWeek());
    f.put("kind", d.kind().name());
    f.put("title", d.title());
    rows.upsert(DAY_UPDATE, DAY_OWNER, DAY_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteDay(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(DAY_DELETE, owner, id, clientAt);
  }

  @Override
  public boolean ownsDay(UUID owner, UUID dayId) {
    return exists(DAY_OWNED, owner, dayId);
  }

  @Override
  public void upsertExercise(UUID owner, UUID id, Instant clientAt, RoutineExerciseData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("routineDayId", d.routineDayId());
    f.put("exerciseId", d.exerciseId());
    f.put("position", d.position());
    f.put("sets", d.sets());
    f.put("repMin", d.repMin());
    f.put("repMax", d.repMax());
    f.put("setScheme", d.setScheme().name());
    f.put("backoffPercent", d.plan().backoffPercent());
    f.put("warmupEnabled", d.warmupEnabled());
    f.put("warmupSets", d.warmupSets());
    f.put("note", d.note());
    f.put("restSeconds", d.restSeconds());
    rows.upsert(EXERCISE_UPDATE, EXERCISE_OWNER, EXERCISE_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteExercise(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(EXERCISE_DELETE, owner, id, clientAt);
  }

  @Override
  public boolean hasExercise(UUID owner, UUID id) {
    return exists(EXERCISE_OWNED, owner, id);
  }
}
