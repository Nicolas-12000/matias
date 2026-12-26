// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.infrastructure;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.ExerciseLookup;
import com.matias.catalog.api.ExerciseScope;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.Muscle;
import com.matias.catalog.api.MuscleRole;
import com.matias.catalog.application.ExerciseRepository;
import com.matias.catalog.domain.Exercise;
import com.matias.catalog.domain.ExerciseDraft;
import com.matias.catalog.domain.ExerciseMuscle;
import com.matias.shared.persistence.OwnedRows;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcExerciseRepository implements ExerciseRepository {

  private static final String INSERT =
      """
      INSERT INTO catalog_exercises (id, owner_id, scope, name, equipment_type, measure, load_direction, laterality,
                                     bodyweight_factor, default_increment)
      VALUES (:id, NULL, 'GLOBAL', :name, :equipment, :measure, :direction, :laterality, :factor, :increment)
      """;

  static final String FIND =
      """
      SELECT id, scope, name, equipment_type, measure, load_direction, laterality, bodyweight_factor,
             default_increment, archived_at
      FROM catalog_exercises
      WHERE id = :id AND scope = 'GLOBAL' AND deleted_at IS NULL
      """;

  static final String MUSCLES =
      "SELECT muscle, role FROM catalog_exercise_muscles WHERE exercise_id = :id ORDER BY muscle";

  static final String UPDATE =
      """
      UPDATE catalog_exercises
      SET name = :name, equipment_type = :equipment, measure = :measure, load_direction = :direction,
          laterality = :laterality, bodyweight_factor = :factor, default_increment = :increment,
          updated_at = now(), client_updated_at = now()
      WHERE id = :id
      """;

  private static final String DELETE_MUSCLES =
      "DELETE FROM catalog_exercise_muscles WHERE exercise_id = :id";

  private static final String INSERT_MUSCLE =
      "INSERT INTO catalog_exercise_muscles (exercise_id, muscle, role) VALUES (:id, :muscle, :role)";

  static final String ARCHIVE =
      """
      UPDATE catalog_exercises
      SET archived_at = COALESCE(archived_at, now()),
          updated_at = CASE WHEN archived_at IS NULL THEN now() ELSE updated_at END
      WHERE id = :id AND scope = 'GLOBAL' AND deleted_at IS NULL
      """;

  static final String PERSONAL_IDS =
      """
      SELECT id FROM catalog_exercises
      WHERE id = ANY(CAST(:ids AS uuid[])) AND scope = 'PERSONAL' AND deleted_at IS NULL
      """;

  // unnest empareja cada id original con su id nuevo en una sola sentencia (sin consultas en
  // bucle).
  static final String CLONE =
      """
      INSERT INTO catalog_exercises (id, owner_id, scope, name, equipment_type, measure,
          load_direction, laterality, bodyweight_factor, default_increment)
      SELECT m.new_id, :owner, 'PERSONAL', e.name, e.equipment_type, e.measure,
          e.load_direction, e.laterality, e.bodyweight_factor, e.default_increment
      FROM catalog_exercises e
      JOIN unnest(CAST(:oldIds AS uuid[]), CAST(:newIds AS uuid[])) AS m(old_id, new_id)
        ON m.old_id = e.id
      """;

  static final String CLONE_MUSCLES =
      """
      INSERT INTO catalog_exercise_muscles (exercise_id, muscle, role)
      SELECT m.new_id, em.muscle, em.role
      FROM catalog_exercise_muscles em
      JOIN unnest(CAST(:oldIds AS uuid[]), CAST(:newIds AS uuid[])) AS m(old_id, new_id)
        ON m.old_id = em.exercise_id
      """;

  static final String USAGE =
      """
      SELECT archived_at IS NOT NULL AS archived FROM catalog_exercises
      WHERE id = :id AND deleted_at IS NULL AND (scope = 'GLOBAL' OR owner_id = :owner)
      """;

  static final String LABELS = "SELECT id, name, measure FROM catalog_exercises WHERE id IN (:ids)";

  static final String PRIMARY_MUSCLES =
      "SELECT exercise_id, muscle FROM catalog_exercise_muscles"
          + " WHERE exercise_id IN (:ids) AND role = 'PRIMARY'";

  static final String PERSONAL_UPDATE =
      """
      UPDATE catalog_exercises
      SET name = :name, equipment_type = :equipment, measure = :measure, load_direction = :direction,
          laterality = :laterality, bodyweight_factor = :factor, default_increment = :increment,
          deleted_at = NULL, client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND scope = 'PERSONAL' AND client_updated_at <= :clientAt
      """;

  // Un ejercicio GLOBAL no tiene dueño: se responde con un id imposible para que cuente como ajeno.
  static final String PERSONAL_OWNER =
      "SELECT COALESCE(owner_id, CAST('00000000-0000-0000-0000-000000000000' AS uuid))"
          + " FROM catalog_exercises WHERE id = :id";

  static final String PERSONAL_INSERT =
      """
      INSERT INTO catalog_exercises (id, owner_id, scope, name, equipment_type, measure, load_direction,
          laterality, bodyweight_factor, default_increment, client_updated_at)
      VALUES (:id, :owner, 'PERSONAL', :name, :equipment, :measure, :direction, :laterality, :factor,
          :increment, :clientAt)
      """;

  static final String PERSONAL_DELETE =
      """
      UPDATE catalog_exercises SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND scope = 'PERSONAL' AND client_updated_at <= :clientAt
        AND deleted_at IS NULL
      """;

  private final OwnedRows rows;

  private final JdbcClient jdbc;

  JdbcExerciseRepository(JdbcClient jdbc, OwnedRows rows) {
    this.jdbc = jdbc;
    this.rows = rows;
  }

  @Override
  public Exercise insertGlobal(UUID id, ExerciseDraft d) {
    jdbc.sql(INSERT)
        .param("id", id)
        .param("name", d.name())
        .param("equipment", d.equipmentType().name())
        .param("measure", d.measure().name())
        .param("direction", d.loadDirection().name())
        .param("laterality", d.laterality().name())
        .param("factor", d.bodyweightFactor())
        .param("increment", d.defaultIncrement())
        .update();
    insertMuscles(id, d.muscles());
    return findGlobal(id).orElseThrow();
  }

  @Override
  public Optional<Exercise> findGlobal(UUID id) {
    return jdbc.sql(FIND)
        .param("id", id)
        .query((rs, row) -> {
          OffsetDateTime archivedAt = rs.getObject("archived_at", OffsetDateTime.class);
          ExerciseDraft data =
              new ExerciseDraft(
                  rs.getString("name"),
                  EquipmentType.valueOf(rs.getString("equipment_type")),
                  Measure.valueOf(rs.getString("measure")),
                  LoadDirection.valueOf(rs.getString("load_direction")),
                  Laterality.valueOf(rs.getString("laterality")),
                  rs.getBigDecimal("bodyweight_factor"),
                  rs.getBigDecimal("default_increment"),
                  List.of());
          return new Exercise(
              rs.getObject("id", UUID.class),
              ExerciseScope.valueOf(rs.getString("scope")),
              data,
              archivedAt == null ? null : archivedAt.toInstant());
        })
        .optional()
        .map(e -> withMuscles(e, loadMuscles(id)));
  }

  @Override
  public void update(UUID id, ExerciseDraft d) {
    jdbc.sql(UPDATE)
        .param("id", id)
        .param("name", d.name())
        .param("equipment", d.equipmentType().name())
        .param("measure", d.measure().name())
        .param("direction", d.loadDirection().name())
        .param("laterality", d.laterality().name())
        .param("factor", d.bodyweightFactor())
        .param("increment", d.defaultIncrement())
        .update();
    jdbc.sql(DELETE_MUSCLES).param("id", id).update();
    insertMuscles(id, d.muscles());
  }

  @Override
  public boolean archiveGlobal(UUID id) {
    return jdbc.sql(ARCHIVE).param("id", id).update() > 0;
  }

  private void insertMuscles(UUID id, List<ExerciseMuscle> muscles) {
    for (ExerciseMuscle m : muscles) {
      jdbc.sql(INSERT_MUSCLE)
          .param("id", id)
          .param("muscle", m.muscle().name())
          .param("role", m.role().name())
          .update();
    }
  }

  private List<ExerciseMuscle> loadMuscles(UUID id) {
    return jdbc.sql(MUSCLES)
        .param("id", id)
        .query((rs, row) ->
            new ExerciseMuscle(
                Muscle.valueOf(rs.getString("muscle")), MuscleRole.valueOf(rs.getString("role"))))
        .list();
  }

  private static Exercise withMuscles(Exercise e, List<ExerciseMuscle> muscles) {
    ExerciseDraft d = e.data();
    return new Exercise(
        e.id(),
        e.scope(),
        new ExerciseDraft(
            d.name(),
            d.equipmentType(),
            d.measure(),
            d.loadDirection(),
            d.laterality(),
            d.bodyweightFactor(),
            d.defaultIncrement(),
            muscles),
        e.archivedAt());
  }

  @Override
  public Map<UUID, UUID> clonePersonal(UUID newOwnerId, Collection<UUID> exerciseIds) {
    if (exerciseIds.isEmpty()) {
      return Map.of();
    }
    List<UUID> oldIds =
        jdbc.sql(PERSONAL_IDS)
            .param("ids", toTextArray(exerciseIds))
            .query((rs, row) -> rs.getObject("id", UUID.class))
            .list();
    if (oldIds.isEmpty()) {
      return Map.of();
    }
    Map<UUID, UUID> mapping = new LinkedHashMap<>();
    oldIds.forEach(id -> mapping.put(id, UUID.randomUUID()));
    String[] olds = toTextArray(mapping.keySet());
    String[] news = toTextArray(mapping.values());
    jdbc.sql(CLONE).param("owner", newOwnerId).param("oldIds", olds).param("newIds", news).update();
    jdbc.sql(CLONE_MUSCLES).param("oldIds", olds).param("newIds", news).update();
    return mapping;
  }

  private static String[] toTextArray(Collection<UUID> ids) {
    return ids.stream().map(UUID::toString).toArray(String[]::new);
  }

  @Override
  public ExerciseLookup.Usage usageFor(UUID ownerId, UUID exerciseId) {
    return jdbc.sql(USAGE)
        .param("id", exerciseId)
        .param("owner", ownerId)
        .query((rs, row) -> rs.getBoolean("archived"))
        .optional()
        .map(archived -> archived ? ExerciseLookup.Usage.ARCHIVED : ExerciseLookup.Usage.USABLE)
        .orElse(ExerciseLookup.Usage.UNAVAILABLE);
  }

  @Override
  public Map<UUID, ExerciseLookup.Label> labelsOf(Collection<UUID> exerciseIds) {
    Map<UUID, ExerciseLookup.Label> labels = new HashMap<>();
    jdbc.sql(LABELS)
        .param("ids", exerciseIds)
        .query((rs, row) ->
            labels.put(
                rs.getObject("id", UUID.class),
                new ExerciseLookup.Label(
                    rs.getString("name"), Measure.valueOf(rs.getString("measure")))))
        .list();
    return labels;
  }

  @Override
  public Map<UUID, java.util.Set<Muscle>> primaryMusclesOf(Collection<UUID> exerciseIds) {
    Map<UUID, java.util.Set<Muscle>> muscles = new HashMap<>();
    jdbc.sql(PRIMARY_MUSCLES)
        .param("ids", exerciseIds)
        .query((rs, row) ->
            muscles
                .computeIfAbsent(
                    rs.getObject("exercise_id", UUID.class),
                    id -> java.util.EnumSet.noneOf(Muscle.class))
                .add(Muscle.valueOf(rs.getString("muscle"))))
        .list();
    return muscles;
  }

  @Override
  public void upsertPersonal(UUID ownerId, UUID id, Instant clientUpdatedAt, ExerciseDraft d) {
    Map<String, Object> fields = new HashMap<>();
    fields.put("name", d.name());
    fields.put("equipment", d.equipmentType().name());
    fields.put("measure", d.measure().name());
    fields.put("direction", d.loadDirection().name());
    fields.put("laterality", d.laterality().name());
    fields.put("factor", d.bodyweightFactor());
    fields.put("increment", d.defaultIncrement());
    var outcome =
        rows.upsert(
            PERSONAL_UPDATE, PERSONAL_OWNER, PERSONAL_INSERT, ownerId, id, clientUpdatedAt, fields);
    if (outcome == OwnedRows.Outcome.WRITTEN) {
      jdbc.sql(DELETE_MUSCLES).param("id", id).update();
      insertMuscles(id, d.muscles());
    }
  }

  @Override
  public void deletePersonal(UUID ownerId, UUID id, Instant clientUpdatedAt) {
    rows.tombstone(PERSONAL_DELETE, ownerId, id, clientUpdatedAt);
  }
}
