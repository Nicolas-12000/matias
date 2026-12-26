// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.coaching.application.InviteCodes;
import com.matias.coaching.domain.InviteCode;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcInviteCodes implements InviteCodes {

  private static final String SAVE =
      """
      INSERT INTO coaching_invite_codes (athlete_id, code, expires_at)
      VALUES (:athlete, :code, now() + interval '24 hours')
      ON CONFLICT (athlete_id) DO UPDATE SET code = EXCLUDED.code, expires_at = EXCLUDED.expires_at
      RETURNING expires_at
      """;
  // Borrar y devolver en una sentencia: dos personas con el mismo código no pueden gastarlo las
  // dos.
  private static final String CONSUME =
      """
      DELETE FROM coaching_invite_codes
      WHERE code = :code AND expires_at > now() AND athlete_id <> :coach
      RETURNING athlete_id
      """;
  private static final String COUNT_FAILURES =
      """
      SELECT count(*) FROM coaching_failed_redeems
      WHERE user_id = :user AND failed_at > now() - interval '1 hour'
      """;
  private static final String RECORD_FAILURE =
      "INSERT INTO coaching_failed_redeems (id, user_id) VALUES (:id, :user)";

  private final JdbcClient jdbc;

  JdbcInviteCodes(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Instant save(UUID athleteId, InviteCode code) {
    return jdbc.sql(SAVE)
        .param("athlete", athleteId)
        .param("code", code.value())
        .query(OffsetDateTime.class)
        .single()
        .toInstant();
  }

  @Override
  public Optional<UUID> consume(InviteCode code, UUID coachId) {
    return jdbc.sql(CONSUME)
        .param("code", code.value())
        .param("coach", coachId)
        .query(UUID.class)
        .optional();
  }

  @Override
  public int failuresInLastHour(UUID userId) {
    return jdbc.sql(COUNT_FAILURES).param("user", userId).query(Integer.class).single();
  }

  @Override
  public void recordFailure(UUID userId) {
    jdbc.sql(RECORD_FAILURE).param("id", UUID.randomUUID()).param("user", userId).update();
  }
}
