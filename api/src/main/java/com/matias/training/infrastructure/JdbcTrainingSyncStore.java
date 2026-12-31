// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.infrastructure;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.persistence.OwnedRows;
import com.matias.training.application.TrainingSyncStore;
import com.matias.training.domain.EquipmentProfileData;
import com.matias.training.domain.ExerciseSettingsData;
import com.matias.training.domain.GymData;
import com.matias.training.domain.PeriodData;
import com.matias.training.domain.SessionData;
import com.matias.training.domain.SetEntryData;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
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
          finished_at = :finishedAt, gym_id = :gymId, status = :status,
          incomplete_reason = :incompleteReason, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SESSION_OWNER = "SELECT owner_id FROM training_sessions WHERE id = :id";
  static final String SESSION_INSERT =
      """
      INSERT INTO training_sessions (id, owner_id, routine_day_id, local_date, started_at, finished_at,
          gym_id, status, incomplete_reason, client_updated_at)
      VALUES (:id, :owner, :routineDayId, :localDate, :startedAt, :finishedAt, :gymId, :status,
          :incompleteReason, :clientAt)
      """;
  // Una sola sesión abierta por persona (AGENTS.md §2): la más antigua se cierra en su última
  // serie.
  static final String OPEN_OTHER =
      """
      SELECT started_at FROM training_sessions
      WHERE owner_id = :owner AND status = 'IN_PROGRESS' AND deleted_at IS NULL AND id <> :id
      """;
  static final String CLOSE_OTHER_OPEN =
      """
      UPDATE training_sessions
      SET status = 'AUTO_CLOSED', updated_at = now(), client_updated_at = now(),
          finished_at = COALESCE((SELECT max(e.performed_at) FROM training_set_entries e
                                  WHERE e.session_id = training_sessions.id AND e.deleted_at IS NULL),
                                 started_at)
      WHERE owner_id = :owner AND status = 'IN_PROGRESS' AND deleted_at IS NULL AND id <> :id
      """;
  static final String LAST_SET_OF =
      "SELECT max(performed_at) FROM training_set_entries WHERE session_id = :id AND deleted_at IS NULL";
  static final String SESSION_DELETE =
      """
      UPDATE training_sessions SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String SESSION_OWNED =
      "SELECT count(*) FROM training_sessions WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  // ---- setEntry (llave natural: sesión + ejercicio + aproximación + número + lado)
  static final String SET_UPDATE =
      """
      UPDATE training_set_entries
      SET exercise_id = :exerciseId, side = :side, weight = :weight, unit = :unit, weight_kg = :weightKg, reps = :reps, duration_seconds = :durationSeconds,
          performed_at = :performedAt, is_warmup = :isWarmup, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SET_OWNER = "SELECT owner_id FROM training_set_entries WHERE id = :id";
  static final String SET_INSERT =
      """
      INSERT INTO training_set_entries (id, owner_id, session_id, exercise_id, set_number, side, weight,
          unit, weight_kg, reps, duration_seconds, performed_at, is_warmup, client_updated_at)
      VALUES (:id, :owner, :sessionId, :exerciseId, :setNumber, :side, :weight, :unit, :weightKg, :reps, :durationSeconds,
          :performedAt, :isWarmup, :clientAt)
      ON CONFLICT (session_id, exercise_id, is_warmup, set_number, COALESCE(side, '')) WHERE deleted_at IS NULL
      DO UPDATE SET weight = EXCLUDED.weight, unit = EXCLUDED.unit, weight_kg = EXCLUDED.weight_kg, reps = EXCLUDED.reps,
          duration_seconds = EXCLUDED.duration_seconds, performed_at = EXCLUDED.performed_at,
          client_updated_at = EXCLUDED.client_updated_at, updated_at = now()
      WHERE training_set_entries.client_updated_at <= EXCLUDED.client_updated_at
      """;
  static final String SET_DELETE =
      """
      UPDATE training_set_entries SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  // ---- gym
  static final String GYM_UPDATE =
      """
      UPDATE training_gyms
      SET name = :name, unit = :unit, is_default = :isDefault, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String GYM_OWNER = "SELECT owner_id FROM training_gyms WHERE id = :id";
  static final String GYM_INSERT =
      """
      INSERT INTO training_gyms (id, owner_id, name, unit, is_default, client_updated_at)
      VALUES (:id, :owner, :name, :unit, :isDefault, :clientAt)
      """;
  static final String GYM_DELETE =
      """
      UPDATE training_gyms SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String GYM_OWNED =
      "SELECT count(*) FROM training_gyms WHERE id = :id AND owner_id = :owner AND deleted_at IS NULL";

  // ---- equipmentProfile (llave natural: gimnasio + tipo de equipo)
  static final String PROFILE_UPDATE =
      """
      UPDATE training_equipment_profiles
      SET gym_id = :gymId, equipment_type = :equipmentType, unit = :unit, bar_weight = :barWeight,
          deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String PROFILE_OWNER =
      "SELECT owner_id FROM training_equipment_profiles WHERE id = :id";
  static final String PROFILE_INSERT =
      """
      INSERT INTO training_equipment_profiles (id, owner_id, gym_id, equipment_type, unit, bar_weight,
          client_updated_at)
      VALUES (:id, :owner, :gymId, :equipmentType, :unit, :barWeight, :clientAt)
      ON CONFLICT (gym_id, equipment_type, unit) WHERE deleted_at IS NULL
      DO UPDATE SET bar_weight = EXCLUDED.bar_weight,
          client_updated_at = EXCLUDED.client_updated_at, updated_at = now()
      WHERE training_equipment_profiles.client_updated_at <= EXCLUDED.client_updated_at
      """;
  static final String PROFILE_BY_KEY =
      """
      SELECT id FROM training_equipment_profiles
      WHERE owner_id = :owner AND gym_id = :gymId AND equipment_type = :equipmentType AND unit = :unit
        AND deleted_at IS NULL
      """;
  static final String PROFILE_DELETE =
      """
      UPDATE training_equipment_profiles
      SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;
  static final String VALUES_CLEAR =
      """
      DELETE FROM training_equipment_profile_values
      WHERE profile_id = :profileId AND (kind <> 'BAR' OR :replaceBars)
      """;
  static final String VALUE_INSERT =
      """
      INSERT INTO training_equipment_profile_values (profile_id, kind, value)
      VALUES (:profileId, :kind, :value)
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
      SET exercise_id = :exerciseId, gym_id = :gymId, unit = :unit, increment = :increment, bar_weight = :barWeight, deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SETTINGS_OWNER =
      "SELECT owner_id FROM training_exercise_settings WHERE id = :id";
  static final String SETTINGS_INSERT =
      """
      INSERT INTO training_exercise_settings (id, owner_id, exercise_id, gym_id, unit, increment, bar_weight, client_updated_at)
      VALUES (:id, :owner, :exerciseId, :gymId, :unit, :increment, :barWeight, :clientAt)
      ON CONFLICT (owner_id, exercise_id, COALESCE(gym_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE deleted_at IS NULL
      DO UPDATE SET unit = EXCLUDED.unit, increment = EXCLUDED.increment, bar_weight = EXCLUDED.bar_weight, client_updated_at = EXCLUDED.client_updated_at,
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
  public void upsertSession(UUID owner, UUID id, Instant clientAt, SessionData incoming) {
    SessionData d =
        incoming.effectiveStatus().equals("IN_PROGRESS")
            ? singleOpen(owner, id, incoming)
            : incoming;
    Map<String, Object> f = new HashMap<>();
    f.put("gymId", d.gymId());
    f.put("status", d.effectiveStatus());
    f.put("incompleteReason", d.incompleteReason());
    f.put("routineDayId", d.routineDayId());
    f.put("localDate", d.localDate());
    f.put("startedAt", ts(d.startedAt()));
    f.put("finishedAt", ts(d.finishedAt()));
    rows.upsert(SESSION_UPDATE, SESSION_OWNER, SESSION_INSERT, owner, id, clientAt, f);
  }

  /**
   * Una sola sesión abierta por persona: si ya había otra más antigua se cierra en su última serie;
   * si la que llega es la más antigua (otro dispositivo sin conexión), entra ya cerrada.
   */
  private SessionData singleOpen(UUID owner, UUID id, SessionData d) {
    List<Instant> others =
        jdbc.sql(OPEN_OTHER)
            .param("owner", owner)
            .param("id", id)
            .query((rs, row) -> rs.getTimestamp(1).toInstant())
            .list();
    if (others.isEmpty()) {
      return d;
    }
    if (others.stream().allMatch(started -> !started.isAfter(d.startedAt()))) {
      jdbc.sql(CLOSE_OTHER_OPEN).param("owner", owner).param("id", id).update();
      return d;
    }
    // shortcut: sin series de esta sesión en la base todavía, cierra en su inicio; subir al llegar
    // sus series
    Instant end =
        jdbc.sql(LAST_SET_OF)
            .param("id", id)
            .query((rs, row) -> rs.getTimestamp(1) == null ? null : rs.getTimestamp(1).toInstant())
            .optional()
            .orElse(null);
    return d.closedAt(end == null ? d.startedAt() : end);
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
    f.put("isWarmup", d.warmup());
    f.put("unit", d.effectiveUnit());
    f.put("weightKg", d.weightKg());
    rows.upsert(SET_UPDATE, SET_OWNER, SET_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteSetEntry(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(SET_DELETE, owner, id, clientAt);
  }

  @Override
  public void upsertGym(UUID owner, UUID id, Instant clientAt, GymData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("name", d.name());
    f.put("unit", d.unit());
    f.put("isDefault", d.defaultGym());
    rows.upsert(GYM_UPDATE, GYM_OWNER, GYM_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteGym(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(GYM_DELETE, owner, id, clientAt);
  }

  @Override
  public boolean ownsGym(UUID owner, UUID gymId) {
    return jdbc.sql(GYM_OWNED).param("id", gymId).param("owner", owner).query(Long.class).single()
        > 0;
  }

  @Override
  public void upsertProfile(UUID owner, UUID id, Instant clientAt, EquipmentProfileData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("id", id);
    f.put("owner", owner);
    f.put("clientAt", ts(clientAt));
    f.put("gymId", d.gymId());
    f.put("equipmentType", d.equipmentType());
    f.put("unit", d.unit());
    f.put("barWeight", d.barWeight());
    UUID profileId = id;
    if (jdbc.sql(PROFILE_UPDATE).params(f).update() == 0) {
      Optional<UUID> existing =
          jdbc.sql(PROFILE_OWNER).param("id", id).query(UUID.class).optional();
      if (existing.isPresent()) {
        if (!existing.get().equals(owner)) {
          throw new NotFoundException(
              ErrorCode.RESOURCE_NOT_FOUND, "Row " + id + " belongs to someone else");
        }
        return; // ya hay algo más reciente: se ignora sin tocar sus valores
      }
      if (jdbc.sql(PROFILE_INSERT).params(f).update() == 0) {
        return; // otro dispositivo ya guardó una versión más reciente de este gimnasio y equipo
      }
      profileId = jdbc.sql(PROFILE_BY_KEY).params(f).query(UUID.class).single();
    }
    replaceValues(profileId, d);
  }

  // shortcut: una sentencia por valor (como máximo 40 por lista); pasar a lote si se vuelve lento
  private void replaceValues(UUID profileId, EquipmentProfileData d) {
    jdbc.sql(VALUES_CLEAR)
        .param("profileId", profileId)
        .param("replaceBars", d.bars() != null)
        .update();
    insertValues(profileId, "BAR", d.barsOrEmpty());
    insertValues(profileId, "PLATE", d.platesOrEmpty());
    insertValues(profileId, "RACK", d.rackOrEmpty());
    insertValues(profileId, "ADDED_LOAD", d.addedLoadsOrEmpty());
  }

  private void insertValues(UUID profileId, String kind, List<BigDecimal> values) {
    for (BigDecimal value : values) {
      jdbc.sql(VALUE_INSERT)
          .param("profileId", profileId)
          .param("kind", kind)
          .param("value", value)
          .update();
    }
  }

  @Override
  public void deleteProfile(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(PROFILE_DELETE, owner, id, clientAt);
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
    // Una app vieja todavía lo manda: no se guarda por qué alguien para (REQ-PROGRESS-6).
    f.put("reason", "OTHER");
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
    f.put("gymId", d.gymId());
    f.put("unit", d.effectiveUnit());
    f.put("increment", d.increment());
    f.put("barWeight", d.barWeight());
    rows.upsert(SETTINGS_UPDATE, SETTINGS_OWNER, SETTINGS_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deleteSettings(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(SETTINGS_DELETE, owner, id, clientAt);
  }
}
