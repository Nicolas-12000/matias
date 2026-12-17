// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.infrastructure;

import com.matias.shared.persistence.OwnedRows;
import com.matias.training.application.TrainingSyncStore;
import com.matias.training.domain.ExerciseSettingsData;
import com.matias.training.domain.PeriodData;
import com.matias.training.domain.SessionData;
import com.matias.training.domain.SetEntryData;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcTrainingSyncStore implements TrainingSyncStore {

  // ---- workoutSession
  static final String SESSION_UPDATE =
      """
      UPDATE training_sessions
      SET routine_day_id = :routineDayId, local_date = :localDate, started_at = :startedAt,
          finished_at = :finishedAt, deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SESSION_OWNER = "SELECT owner_id FROM training_sessions WHERE id = :id";
  static final String SESSION_INSERT =
      """
      INSERT INTO training_sessions (id, owner_id, routine_day_id, local_date, started_at, finished_at,
          client_updated_at)
      VALUES (:id, :owner, :routineDayId, :localDate, :startedAt, :finishedAt, :clientAt)
      """;
  static final String SESSION_DELETE =
      """
      UPDATE training_sessions SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String SESSION_OWNED =
      "SELECT count(*) FROM training_sessions WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  // ---- setEntry (llave natural: sesión + ejercicio + número + lado)
  static final String SET_UPDATE =
      """
      UPDATE training_set_entries
      SET side = :side, weight = :weight, reps = :reps, duration_seconds = :durationSeconds,
          performed_at = :performedAt, deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SET_OWNER = "SELECT owner_id FROM training_set_entries WHERE id = :id";
  static final String SET_INSERT =
      """
      INSERT INTO training_set_entries (id, owner_id, session_id, exercise_id, set_number, side, weight,
          reps, duration_seconds, performed_at, client_updated_at)
      VALUES (:id, :owner, :sessionId, :exerciseId, :setNumber, :side, :weight, :reps, :durationSeconds,
          :performedAt, :clientAt)
      ON CONFLICT (session_id, exercise_id, set_number, COALESCE(side, '')) WHERE deleted_at IS NULL
      DO UPDATE SET weight = EXCLUDED.weight, reps = EXCLUDED.reps,
          duration_seconds = EXCLUDED.duration_seconds, performed_at = EXCLUDED.performed_at,
          client_updated_at = EXCLUDED.client_updated_at, updated_at = now()
      WHERE training_set_entries.client_updated_at <= EXCLUDED.client_updated_at
      """;
  static final String SET_DELETE =
      """
      UPDATE training_set_entries SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  // ---- deloadPeriod
  static final String DELOAD_UPDATE =
      """
      UPDATE training_deload_periods
      SET starts_on = :startsOn, ends_on = :endsOn, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String DELOAD_OWNER = "SELECT owner_id FROM training_deload_periods WHERE id = :id";
  static final String DELOAD_INSERT =
      """
      INSERT INTO training_deload_periods (id, owner_id, starts_on, ends_on, client_updated_at)
      VALUES (:id, :owner, :startsOn, :endsOn, :clientAt)
      """;
  static final String DELOAD_DELETE =
      """
      UPDATE training_deload_periods SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  // ---- pausePeriod
  static final String PAUSE_UPDATE =
      """
      UPDATE training_pause_periods
      SET starts_on = :startsOn, ends_on = :endsOn, reason = :reason, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String PAUSE_OWNER = "SELECT owner_id FROM training_pause_periods WHERE id = :id";
  static final String PAUSE_INSERT =
      """
      INSERT INTO training_pause_periods (id, owner_id, starts_on, ends_on, reason, client_updated_at)
      VALUES (:id, :owner, :startsOn, :endsOn, :reason, :clientAt)
      """;
  static final String PAUSE_DELETE =
      """
      UPDATE training_pause_periods SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  // ---- exerciseSettings (llave natural: dueño + ejercicio)
  static final String SETTINGS_UPDATE =
      """
      UPDATE training_exercise_settings
      SET increment = :increment, deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SETTINGS_OWNER =
      "SELECT owner_id FROM training_exercise_settings WHERE id = :id";
  static final String SETTINGS_INSERT =
      """
      INSERT INTO training_exercise_settings (id, owner_id, exercise_id, increment, client_updated_at)
      VALUES (:id, :owner, :exerciseId, :increment, :clientAt)
      ON CONFLICT (owner_id, exercise_id) WHERE deleted_at IS NULL
      DO UPDATE SET increment = EXCLUDED.increment, client_updated_at = EXCLUDED.client_updated_at,
          updated_at = now()
      WHERE training_exercise_settings.client_updated_at <= EXCLUDED.client_updated_at
      """;
  static final String SETTINGS_DELETE =
      """
      UPDATE training_exercise_settings
      SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  private final OwnedRows rows;

  private final JdbcClient jdbc;

  JdbcTrainingSyncStore(OwnedRows rows, JdbcClient jdbc) {
    this.rows = rows;
    this.jdbc = jdbc;
  }

  private static Timestamp ts(Instant instant) {
    return instant == null ? null : Timestamp.from(instant);
  }

  @Override
  public void upsertSession(UUID owner, UUID id, Instant clientAt, SessionData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("routineDayId", d.routineDayId());
    f.put("localDate", d.localDate());
    f.put("startedAt", ts(d.startedAt()));
    f.put("finishedAt", ts(d.finishedAt()));
    rows.upsert(SESSION_UPDATE, SESSION_OWNER, SESSION_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteSession(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(SESSION_DELETE, owner, id, clientAt);
  }

  @Override
  public boolean ownsSession(UUID owner, UUID sessionId) {
    return jdbc.sql(SESSION_OWNED)
            .param("id", sessionId)
            .param("owner", owner)
            .query(Long.class)
            .single()
        > 0;
  }

  @Override
  public void upsertSetEntry(UUID owner, UUID id, Instant clientAt, SetEntryData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("sessionId", d.sessionId());
    f.put("exerciseId", d.exerciseId());
    f.put("setNumber", d.setNumber());
    f.put("side", d.side());
    f.put("weight", d.weight());
    f.put("reps", d.reps());
    f.put("durationSeconds", d.durationSeconds());
    f.put("performedAt", ts(d.performedAt()));
    rows.upsert(SET_UPDATE, SET_OWNER, SET_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteSetEntry(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(SET_DELETE, owner, id, clientAt);
  }

  @Override
  public void upsertDeload(UUID owner, UUID id, Instant clientAt, PeriodData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("startsOn", d.startsOn());
    f.put("endsOn", d.endsOn());
    rows.upsert(DELOAD_UPDATE, DELOAD_OWNER, DELOAD_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteDeload(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(DELOAD_DELETE, owner, id, clientAt);
  }

  @Override
  public void upsertPause(UUID owner, UUID id, Instant clientAt, PeriodData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("startsOn", d.startsOn());
    f.put("endsOn", d.endsOn());
    f.put("reason", d.reason());
    rows.upsert(PAUSE_UPDATE, PAUSE_OWNER, PAUSE_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deletePause(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(PAUSE_DELETE, owner, id, clientAt);
  }

  @Override
  public void upsertSettings(UUID owner, UUID id, Instant clientAt, ExerciseSettingsData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("exerciseId", d.exerciseId());
    f.put("increment", d.increment());
    rows.upsert(SETTINGS_UPDATE, SETTINGS_OWNER, SETTINGS_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteSettings(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(SETTINGS_DELETE, owner, id, clientAt);
  }
}
