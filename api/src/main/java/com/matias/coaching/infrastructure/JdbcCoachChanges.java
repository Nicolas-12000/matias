// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.infrastructure;

import com.matias.coaching.application.CoachChanges;
import com.matias.coaching.domain.ChangeCursor;
import com.matias.coaching.domain.CoachChange;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Repository
class JdbcCoachChanges implements CoachChanges {

  private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {};
  private static final String INSERT =
      """
      INSERT INTO coaching_routine_changes
          (id, athlete_id, coach_id, entity, entity_id, state_before, state_after, changed_at)
      VALUES (:id, :athlete, :coach, :entity, :entityId, :before, :after, :changedAt)
      """;
  private static final String PAGE =
      """
      SELECT id, coach_id, entity, entity_id, state_before, state_after, changed_at
      FROM coaching_routine_changes
      WHERE athlete_id = :athlete AND (changed_at, id) < (:at, :id)
      ORDER BY changed_at DESC, id DESC LIMIT :limit
      """;

  private final JdbcClient jdbc;
  private final NamedParameterJdbcTemplate batch;
  private final JsonMapper json;

  JdbcCoachChanges(JdbcClient jdbc, NamedParameterJdbcTemplate batch, JsonMapper json) {
    this.jdbc = jdbc;
    this.batch = batch;
    this.json = json;
  }

  @Override
  public void saveAll(UUID athleteId, List<CoachChange> changes) {
    if (changes.isEmpty()) {
      return;
    }
    batch.batchUpdate(
        INSERT,
        changes.stream()
            .map(c ->
                new MapSqlParameterSource()
                    .addValue("id", c.id())
                    .addValue("athlete", athleteId)
                    .addValue("coach", c.coachId())
                    .addValue("entity", c.entity())
                    .addValue("entityId", c.entityId())
                    .addValue("before", write(c.before()))
                    .addValue("after", write(c.after()))
                    .addValue("changedAt", c.changedAt().atOffset(ZoneOffset.UTC)))
            .toArray(SqlParameterSource[]::new));
  }

  @Override
  public List<CoachChange> page(UUID athleteId, ChangeCursor after, int limit) {
    return jdbc.sql(PAGE)
        .param("athlete", athleteId)
        .param("at", after.changedAt().atOffset(ZoneOffset.UTC))
        .param("id", after.id())
        .param("limit", limit)
        .query((rs, row) ->
            new CoachChange(
                rs.getObject("id", UUID.class),
                rs.getObject("coach_id", UUID.class),
                rs.getString("entity"),
                rs.getObject("entity_id", UUID.class),
                read(rs.getString("state_before")),
                read(rs.getString("state_after")),
                rs.getObject("changed_at", OffsetDateTime.class).toInstant()))
        .list();
  }

  private String write(Map<String, Object> state) {
    return state == null ? null : json.writeValueAsString(state);
  }

  private Map<String, Object> read(String state) {
    return state == null ? null : json.readValue(state, MAP);
  }
}
