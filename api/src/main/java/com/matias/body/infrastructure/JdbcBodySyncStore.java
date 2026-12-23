// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.infrastructure;

import com.matias.body.application.BodySyncStore;
import com.matias.body.domain.BodyPhaseData;
import com.matias.body.domain.ProfileSettingsData;
import com.matias.body.domain.WeightGoalData;
import com.matias.shared.persistence.OwnedRows;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Repository;

@Repository
class JdbcBodySyncStore implements BodySyncStore {

  // La meta usa el id del dueño como llave (:id = :owner).
  static final String GOAL_UPDATE =
      """
      UPDATE body_goals
      SET target_kg = :targetKg, deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String GOAL_OWNER = "SELECT owner_id FROM body_goals WHERE owner_id = :id";
  static final String GOAL_INSERT =
      "INSERT INTO body_goals (owner_id, target_kg, client_updated_at) VALUES (:owner, :targetKg, :clientAt)";
  static final String GOAL_DELETE =
      """
      UPDATE body_goals SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  static final String PHASE_UPDATE =
      """
      UPDATE body_phases
      SET phase = :phase, started_on = :startedOn, ended_on = :endedOn, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String PHASE_OWNER = "SELECT owner_id FROM body_phases WHERE id = :id";
  static final String PHASE_INSERT =
      """
      INSERT INTO body_phases (id, owner_id, phase, started_on, ended_on, client_updated_at)
      VALUES (:id, :owner, :phase, :startedOn, :endedOn, :clientAt)
      """;
  static final String PHASE_DELETE =
      """
      UPDATE body_phases SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  // Una fila por persona: la llave es el dueño, como la meta.
  static final String SETTINGS_UPDATE =
      """
      UPDATE body_profile_settings
      SET sex = :sex, level = :level, training_since = :trainingSince, warmups = :warmups, cut_kg = :cutKg,
          maintain_kg = :maintainKg, bulk_from_kg = :bulkFromKg, bulk_to_kg = :bulkToKg, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE owner_id = :owner AND client_updated_at <= :clientAt
      """;
  static final String SETTINGS_OWNER =
      "SELECT owner_id FROM body_profile_settings WHERE owner_id = :id";
  static final String SETTINGS_INSERT =
      """
      INSERT INTO body_profile_settings (owner_id, sex, level, training_since, warmups, cut_kg, maintain_kg,
          bulk_from_kg, bulk_to_kg, client_updated_at)
      VALUES (:owner, :sex, :level, :trainingSince, :warmups, :cutKg, :maintainKg, :bulkFromKg, :bulkToKg, :clientAt)
      """;
  static final String SETTINGS_DELETE =
      """
      UPDATE body_profile_settings SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  private final OwnedRows rows;

  JdbcBodySyncStore(OwnedRows rows) {
    this.rows = rows;
  }

  @Override
  public void upsertGoal(UUID owner, Instant clientAt, WeightGoalData d) {
    rows.upsert(
        GOAL_UPDATE,
        GOAL_OWNER,
        GOAL_INSERT,
        owner,
        owner,
        clientAt,
        Map.of("targetKg", d.targetKg()));
  }

  @Override
  public void deleteGoal(UUID owner, Instant clientAt) {
    rows.tombstone(GOAL_DELETE, owner, owner, clientAt);
  }

  @Override
  public void upsertPhase(UUID owner, UUID id, Instant clientAt, BodyPhaseData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("phase", d.phase());
    f.put("startedOn", d.startedOn());
    f.put("endedOn", d.endedOn());
    rows.upsert(PHASE_UPDATE, PHASE_OWNER, PHASE_INSERT, owner, id, clientAt, f);
  }

  @Override
  public void deletePhase(UUID owner, UUID id, Instant clientAt) {
    rows.tombstone(PHASE_DELETE, owner, id, clientAt);
  }

  @Override
  public void upsertSettings(UUID owner, Instant clientAt, ProfileSettingsData d) {
    Map<String, Object> f = new HashMap<>();
    f.put("sex", d.sex());
    f.put("level", d.level());
    f.put("trainingSince", d.trainingSince());
    f.put("warmups", d.warmups());
    f.put("cutKg", d.cutKg());
    f.put("maintainKg", d.maintainKg());
    f.put("bulkFromKg", d.bulkFromKg());
    f.put("bulkToKg", d.bulkToKg());
    rows.upsert(SETTINGS_UPDATE, SETTINGS_OWNER, SETTINGS_INSERT, owner, owner, clientAt, f);
  }

  @Override
  public void deleteSettings(UUID owner, Instant clientAt) {
    rows.tombstone(SETTINGS_DELETE, owner, owner, clientAt);
  }
}
