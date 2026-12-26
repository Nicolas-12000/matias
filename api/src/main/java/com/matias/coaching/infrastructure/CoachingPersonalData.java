// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.shared.account.Batches;
import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import com.matias.sync.api.SyncChangeRows;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Los vínculos son de las dos personas; la lista de cambios es solo del entrenado, porque describe
 * su rutina (REQ-COACH-10).
 */
@Component
class CoachingPersonalData implements PersonalDataPort {

  private static final String LINKS =
      """
      SELECT 'coachingLink' AS entity, id, COALESCE(ended_at, accepted_at, created_at) AS updated_at, false AS deleted,
             jsonb_build_object('athleteId', athlete_id, 'coachId', coach_id, 'status', status, 'createdAt', created_at,
                 'acceptedAt', accepted_at, 'authorizationVersion', authorization_version, 'endedAt', ended_at) AS data
      FROM coaching_links WHERE athlete_id = :user OR coach_id = :user
      ORDER BY created_at, id
      """;
  private static final String CHANGES =
      """
      SELECT 'coachChange' AS entity, id, changed_at AS updated_at, false AS deleted,
             jsonb_build_object('coachId', coach_id, 'entity', entity, 'entityId', entity_id,
                 'before', CAST(state_before AS jsonb), 'after', CAST(state_after AS jsonb)) AS data
      FROM coaching_routine_changes WHERE athlete_id = :user
      ORDER BY changed_at, id
      """;
  private static final String DELETE_CHANGES =
      "DELETE FROM coaching_routine_changes WHERE id IN"
          + " (SELECT id FROM coaching_routine_changes WHERE athlete_id = :user LIMIT :batch)";
  private static final String DELETE_LINKS =
      "DELETE FROM coaching_links WHERE athlete_id = :user OR coach_id = :user";
  private static final String DELETE_CODE =
      "DELETE FROM coaching_invite_codes WHERE athlete_id = :user";
  private static final String DELETE_FAILURES =
      "DELETE FROM coaching_failed_redeems WHERE user_id = :user";

  private final JdbcClient jdbc;

  CoachingPersonalData(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<PersonalRow> exportFor(UUID ownerId) {
    return Stream.of(LINKS, CHANGES)
        .flatMap(sql ->
            jdbc.sql(sql).param("user", ownerId).query(SyncChangeRows.MAPPER).list().stream())
        .map(r -> new PersonalRow(r.entity(), r.id(), r.updatedAt(), r.deleted(), r.data()))
        .toList();
  }

  @Override
  public void deleteFor(UUID ownerId) {
    Batches.delete(jdbc.sql(DELETE_CHANGES).param("user", ownerId));
    jdbc.sql(DELETE_LINKS).param("user", ownerId).update();
    jdbc.sql(DELETE_CODE).param("user", ownerId).update();
    jdbc.sql(DELETE_FAILURES).param("user", ownerId).update();
  }
}
