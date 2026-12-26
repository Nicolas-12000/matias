// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.routines.api.DayKind;
import com.matias.routines.api.SetScheme;
import com.matias.routines.api.TodayPlanLookup;
import com.matias.routines.api.Visibility;
import com.matias.routines.application.RoutineRepository;
import com.matias.routines.domain.PlannedSets;
import com.matias.routines.domain.RoutineCursor;
import com.matias.routines.domain.RoutineDay;
import com.matias.routines.domain.RoutineDetail;
import com.matias.routines.domain.RoutineExercise;
import com.matias.routines.domain.RoutineExercisePlan;
import com.matias.routines.domain.RoutineSummary;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcRoutineRepository implements RoutineRepository {

  static final String PUBLIC_PAGE =
      """
      SELECT r.id, r.owner_id, r.name, r.updated_at
      FROM routines r
      WHERE r.visibility = 'PUBLIC' AND r.deleted_at IS NULL
        AND r.name ILIKE :pattern ESCAPE '\\'
        AND (CAST(:afterAt AS timestamptz) IS NULL
             OR (r.updated_at, r.id) < (CAST(:afterAt AS timestamptz), CAST(:afterId AS uuid)))
      ORDER BY r.updated_at DESC, r.id DESC
      LIMIT :limit
      """;

  static final String PLANNED =
      """
      SELECT d.routine_id, d.day_of_week, d.title, e.exercise_id, e.sets
      FROM routines_days d
      LEFT JOIN routines_exercises e ON e.routine_day_id = d.id AND e.deleted_at IS NULL
      WHERE d.routine_id IN (:ids) AND d.kind = 'WORKOUT' AND d.deleted_at IS NULL
      ORDER BY d.day_of_week, e.position
      """;

  static final String FIND_PUBLIC =
      "SELECT id, name, visibility FROM routines"
          + " WHERE id = :id AND visibility = 'PUBLIC' AND deleted_at IS NULL";

  static final String DAYS =
      """
      SELECT id, day_of_week, kind, title FROM routines_days
      WHERE routine_id = :routineId AND deleted_at IS NULL
      ORDER BY day_of_week
      """;

  static final String EXERCISES =
      """
      SELECT e.routine_day_id, e.exercise_id, e.position, e.sets, e.rep_min, e.rep_max,
             e.set_scheme, e.backoff_percent, e.warmup_enabled, e.warmup_sets, e.note, e.rest_seconds
      FROM routines_exercises e
      JOIN routines_days d ON d.id = e.routine_day_id
      WHERE d.routine_id = :routineId AND d.deleted_at IS NULL AND e.deleted_at IS NULL
      ORDER BY d.day_of_week, e.position
      """;

  private static final String INSERT_ROUTINE =
      """
      INSERT INTO routines (id, owner_id, name, visibility, copied_from_id, is_active)
      VALUES (:id, :owner, :name, 'PRIVATE', :copiedFrom, false)
      """;

  private static final String INSERT_DAY =
      """
      INSERT INTO routines_days (id, owner_id, routine_id, day_of_week, kind, title)
      VALUES (:id, :owner, :routineId, :dayOfWeek, :kind, :title)
      """;

  private static final String INSERT_EXERCISE =
      """
      INSERT INTO routines_exercises (id, owner_id, routine_day_id, exercise_id, position, sets,
          rep_min, rep_max, set_scheme, backoff_percent, warmup_enabled, warmup_sets, note, rest_seconds)
      VALUES (:id, :owner, :dayId, :exerciseId, :position, :sets, :repMin, :repMax, :scheme,
          :backoff, :warmup, :warmupSets, :note, :restSeconds)
      """;

  static final String UNPUBLISH =
      """
      UPDATE routines
      SET visibility = 'PRIVATE', updated_at = now(), client_updated_at = now()
      WHERE id = :id AND deleted_at IS NULL AND visibility = 'PUBLIC'
      """;

  // unnest empareja cada dueño con el día de la semana de su fecha local: una sola consulta.
  static final String PLANS =
      """
      SELECT q.owner_id, d.kind, d.title
      FROM unnest(CAST(:owners AS uuid[]), CAST(:days AS int[])) AS q(owner_id, dow)
      JOIN routines r ON r.owner_id = q.owner_id AND r.is_active AND r.deleted_at IS NULL
      JOIN routines_days d ON d.routine_id = r.id AND d.day_of_week = q.dow AND d.deleted_at IS NULL
      """;

  static final String EXISTS =
      "SELECT count(*) FROM routines WHERE id = :id AND deleted_at IS NULL";

  private final JdbcClient jdbc;

  private final NamedParameterJdbcTemplate batch;

  JdbcRoutineRepository(JdbcClient jdbc, NamedParameterJdbcTemplate batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  @Override
  public List<RoutineSummary> findPublicPage(String search, RoutineCursor after, int limit) {
    // Los comodines de la persona son texto, no comodines.
    String literal = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    return jdbc.sql(PUBLIC_PAGE)
        .param("pattern", "%" + literal + "%")
        .param(
            "afterAt",
            after == null
                ? null
                : OffsetDateTime.ofInstant(after.updatedAt(), java.time.ZoneOffset.UTC))
        .param("afterId", after == null ? null : after.id().toString())
        .param("limit", limit)
        .query((rs, row) ->
            new RoutineSummary(
                rs.getObject("id", UUID.class),
                rs.getObject("owner_id", UUID.class),
                rs.getString("name"),
                rs.getObject("updated_at", OffsetDateTime.class).toInstant()))
        .list();
  }

  @Override
  public List<PlannedSets> plannedSetsOf(Collection<UUID> routineIds) {
    return jdbc.sql(PLANNED)
        .param("ids", routineIds)
        .query((rs, row) ->
            new PlannedSets(
                rs.getObject("routine_id", UUID.class),
                rs.getInt("day_of_week"),
                rs.getString("title"),
                rs.getObject("exercise_id", UUID.class),
                rs.getInt("sets")))
        .list();
  }

  @Override
  public Optional<RoutineDetail> findPublic(UUID id) {
    return jdbc.sql(FIND_PUBLIC)
        .param("id", id)
        .query((rs, row) ->
            new RoutineDetail(
                id,
                rs.getString("name"),
                Visibility.valueOf(rs.getString("visibility")),
                List.of()))
        .optional()
        .map(head -> new RoutineDetail(head.id(), head.name(), head.visibility(), loadDays(id)));
  }

  // Dos consultas (días y ejercicios) y se unen en memoria: sin una consulta por día.
  private List<RoutineDay> loadDays(UUID routineId) {
    Map<UUID, List<RoutineExercise>> byDay = new TreeMap<>();
    jdbc.sql(EXERCISES)
        .param("routineId", routineId)
        .query((rs, row) -> {
          var plan =
              new RoutineExercisePlan(
                  rs.getInt("sets"),
                  rs.getInt("rep_min"),
                  rs.getInt("rep_max"),
                  SetScheme.valueOf(rs.getString("set_scheme")),
                  rs.getInt("backoff_percent"));
          byDay
              .computeIfAbsent(rs.getObject("routine_day_id", UUID.class), k -> new ArrayList<>())
              .add(
                  new RoutineExercise(
                      rs.getObject("exercise_id", UUID.class),
                      rs.getInt("position"),
                      plan,
                      rs.getBoolean("warmup_enabled"),
                      rs.getObject("warmup_sets", Integer.class),
                      rs.getString("note"),
                      rs.getObject("rest_seconds", Integer.class)));
          return null;
        })
        .list();
    return jdbc.sql(DAYS)
        .param("routineId", routineId)
        .query((rs, row) ->
            new RoutineDay(
                rs.getInt("day_of_week"),
                DayKind.valueOf(rs.getString("kind")),
                rs.getString("title"),
                byDay.getOrDefault(rs.getObject("id", UUID.class), List.of())))
        .list();
  }

  @Override
  public RoutineDetail insertCopy(UUID ownerId, UUID copiedFromId, RoutineDetail routine) {
    UUID routineId = UUID.randomUUID();
    jdbc.sql(INSERT_ROUTINE)
        .param("id", routineId)
        .param("owner", ownerId)
        .param("name", routine.name())
        .param("copiedFrom", copiedFromId)
        .update();
    List<SqlParameterSource> days = new ArrayList<>();
    List<SqlParameterSource> exercises = new ArrayList<>();
    for (RoutineDay day : routine.days()) {
      UUID dayId = UUID.randomUUID();
      days.add(
          new MapSqlParameterSource()
              .addValue("id", dayId)
              .addValue("owner", ownerId)
              .addValue("routineId", routineId)
              .addValue("dayOfWeek", day.dayOfWeek())
              .addValue("kind", day.kind().name())
              .addValue("title", day.title()));
      for (RoutineExercise e : day.exercises()) {
        exercises.add(
            new MapSqlParameterSource()
                .addValue("id", UUID.randomUUID())
                .addValue("owner", ownerId)
                .addValue("dayId", dayId)
                .addValue("exerciseId", e.exerciseId())
                .addValue("position", e.position())
                .addValue("sets", e.plan().sets())
                .addValue("repMin", e.plan().repMin())
                .addValue("repMax", e.plan().repMax())
                .addValue("scheme", e.plan().setScheme().name())
                .addValue("backoff", e.plan().backoffPercent())
                .addValue("warmup", e.warmupEnabled())
                .addValue("warmupSets", e.warmupSets())
                .addValue("note", e.note())
                .addValue("restSeconds", e.restSeconds()));
      }
    }
    batch.batchUpdate(INSERT_DAY, days.toArray(SqlParameterSource[]::new));
    batch.batchUpdate(INSERT_EXERCISE, exercises.toArray(SqlParameterSource[]::new));
    return new RoutineDetail(routineId, routine.name(), Visibility.PRIVATE, routine.days());
  }

  @Override
  public boolean unpublish(UUID routineId) {
    if (jdbc.sql(UNPUBLISH).param("id", routineId).update() > 0) {
      return true;
    }
    // Ya era privada (éxito, es idempotente) o no existe.
    return jdbc.sql(EXISTS).param("id", routineId).query(Long.class).single() > 0;
  }

  @Override
  public Map<UUID, TodayPlanLookup.TodayPlan> plansFor(Map<UUID, LocalDate> localDates) {
    UUID[] owners = localDates.keySet().toArray(UUID[]::new);
    Integer[] days =
        java.util.Arrays.stream(owners)
            .map(o -> localDates.get(o).getDayOfWeek().getValue())
            .toArray(Integer[]::new);
    Map<UUID, TodayPlanLookup.TodayPlan> plans = new java.util.HashMap<>();
    jdbc.sql(PLANS)
        .param("owners", owners)
        .param("days", days)
        .query((rs, row) ->
            plans.put(
                rs.getObject("owner_id", UUID.class),
                new TodayPlanLookup.TodayPlan(
                    DayKind.valueOf(rs.getString("kind")), rs.getString("title"))))
        .list();
    return plans;
  }
}
