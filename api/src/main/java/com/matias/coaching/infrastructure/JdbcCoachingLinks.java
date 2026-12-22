// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.coaching.application.CoachingLinks;
import com.matias.coaching.domain.CoachingLink;
import com.matias.coaching.domain.LinkStatus;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcCoachingLinks implements CoachingLinks {

  private static final String REQUEST =
      """
      INSERT INTO coaching_links (id, athlete_id, coach_id, status)
      VALUES (:id, :athlete, :coach, 'PENDING')
      ON CONFLICT (athlete_id, coach_id) WHERE status <> 'REVOKED' DO NOTHING
      """;
  private static final String FIND_OPEN =
      """
      SELECT id, athlete_id, coach_id, status, created_at, accepted_at FROM coaching_links
      WHERE athlete_id = :athlete AND coach_id = :coach AND status <> 'REVOKED'
      """;
  // shortcut: 200 vínculos por persona en una sola página; paginar si alguien llega a tener más.
  private static final String OPEN_OF =
      """
      SELECT id, athlete_id, coach_id, status, created_at, accepted_at FROM coaching_links
      WHERE (athlete_id = :user OR coach_id = :user) AND status <> 'REVOKED'
      ORDER BY created_at DESC, id LIMIT 200
      """;
  private static final String FIND =
      """
      SELECT id, athlete_id, coach_id, status, created_at, accepted_at FROM coaching_links
      WHERE id = :id AND (athlete_id = :user OR coach_id = :user)
      """;
  private static final String ACTIVATE =
      """
      UPDATE coaching_links
      SET status = 'ACTIVE', accepted_at = now(), authorization_version = :version
      WHERE id = :id AND athlete_id = :athlete AND status = 'PENDING'
      """;
  private static final String REVOKE =
      """
      UPDATE coaching_links SET status = 'REVOKED', ended_at = now(), ended_by = :by
      WHERE id = :id AND status <> 'REVOKED'
      """;
  private static final String IS_ACTIVE =
      """
      SELECT count(*) FROM coaching_links
      WHERE athlete_id = :athlete AND coach_id = :coach AND status = 'ACTIVE'
      """;

  private final JdbcClient jdbc;

  JdbcCoachingLinks(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public CoachingLink request(UUID athleteId, UUID coachId) {
    jdbc.sql(REQUEST)
        .param("id", UUID.randomUUID())
        .param("athlete", athleteId)
        .param("coach", coachId)
        .update();
    return jdbc.sql(FIND_OPEN)
        .param("athlete", athleteId)
        .param("coach", coachId)
        .query(JdbcCoachingLinks::map)
        .single();
  }

  @Override
  public List<CoachingLink> openOf(UUID userId) {
    return jdbc.sql(OPEN_OF).param("user", userId).query(JdbcCoachingLinks::map).list();
  }

  @Override
  public Optional<CoachingLink> find(UUID linkId, UUID userId) {
    return jdbc.sql(FIND)
        .param("id", linkId)
        .param("user", userId)
        .query(JdbcCoachingLinks::map)
        .optional();
  }

  @Override
  public void activate(UUID linkId, UUID athleteId, String authorizationVersion) {
    jdbc.sql(ACTIVATE)
        .param("id", linkId)
        .param("athlete", athleteId)
        .param("version", authorizationVersion)
        .update();
  }

  @Override
  public void revoke(UUID linkId, UUID endedBy) {
    jdbc.sql(REVOKE).param("id", linkId).param("by", endedBy).update();
  }

  @Override
  public boolean isActive(UUID athleteId, UUID coachId) {
    return jdbc.sql(IS_ACTIVE)
            .param("athlete", athleteId)
            .param("coach", coachId)
            .query(Long.class)
            .single()
        > 0;
  }

  private static CoachingLink map(ResultSet rs, int row) throws SQLException {
    OffsetDateTime acceptedAt = rs.getObject("accepted_at", OffsetDateTime.class);
    return new CoachingLink(
        rs.getObject("id", UUID.class),
        rs.getObject("athlete_id", UUID.class),
        rs.getObject("coach_id", UUID.class),
        LinkStatus.valueOf(rs.getString("status")),
        rs.getObject("created_at", OffsetDateTime.class).toInstant(),
        acceptedAt == null ? null : acceptedAt.toInstant());
  }
}
