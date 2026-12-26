// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.matias.TestcontainersConfiguration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class PublicRoutinesApiTest {

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private UUID author() {
    return UUID.randomUUID();
  }

  private UUID insertPersonalExercise(UUID owner) {
    UUID id = UUID.randomUUID();
    jdbc.sql(
            """
            INSERT INTO catalog_exercises (id, owner_id, scope, name, equipment_type, measure,
                load_direction, laterality)
            VALUES (:id, :owner, 'PERSONAL', 'My curl', 'DUMBBELL', 'REPS', 'ADDED', 'BILATERAL')
            """)
        .param("id", id)
        .param("owner", owner)
        .update();
    jdbc.sql(
            "INSERT INTO catalog_exercise_muscles (exercise_id, muscle, role)"
                + " VALUES (:id, 'BICEPS', 'PRIMARY')")
        .param("id", id)
        .update();
    return id;
  }

  private UUID insertRoutine(UUID owner, String visibility, UUID personalExercise) {
    UUID routine = UUID.randomUUID();
    UUID day = UUID.randomUUID();
    jdbc.sql(
            "INSERT INTO routines (id, owner_id, name, visibility) VALUES (:id, :o, 'Push pull', :v)")
        .param("id", routine)
        .param("o", owner)
        .param("v", visibility)
        .update();
    jdbc.sql(
            "INSERT INTO routines_days (id, owner_id, routine_id, day_of_week, kind, title)"
                + " VALUES (:id, :o, :r, 1, 'WORKOUT', 'Upper')")
        .param("id", day)
        .param("o", owner)
        .param("r", routine)
        .update();
    jdbc.sql(
            "INSERT INTO routines_days (id, owner_id, routine_id, day_of_week, kind)"
                + " VALUES (:id, :o, :r, 2, 'REST')")
        .param("id", UUID.randomUUID())
        .param("o", owner)
        .param("r", routine)
        .update();
    String globalId =
        jdbc.sql("SELECT CAST(id AS text) FROM catalog_exercises WHERE scope = 'GLOBAL' LIMIT 1")
            .query(String.class)
            .single();
    for (var ex : new String[][] {{globalId, "1"}, {personalExercise.toString(), "2"}}) {
      jdbc.sql(
              """
              INSERT INTO routines_exercises (id, owner_id, routine_day_id, exercise_id, position,
                  sets, rep_min, rep_max, set_scheme, warmup_enabled)
              VALUES (:id, :o, :d, CAST(:e AS uuid), :p, 3, 8, 12, 'STRAIGHT', true)
              """)
          .param("id", UUID.randomUUID())
          .param("o", owner)
          .param("d", day)
          .param("e", ex[0])
          .param("p", Integer.parseInt(ex[1]))
          .update();
    }
    return routine;
  }

  @Test
  void listsOnlyPublicRoutinesAndPaginates() throws Exception {
    UUID owner = author();
    UUID pub = insertRoutine(owner, "PUBLIC", insertPersonalExercise(owner));
    UUID priv = insertRoutine(owner, "PRIVATE", insertPersonalExercise(owner));

    String all =
        mvc.perform(get("/v1/routines/public").param("limit", "200").with(user("reader")))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    assertThat(JsonPath.<java.util.List<String>>read(all, "$.items[*].id"))
        .contains(pub.toString())
        .doesNotContain(priv.toString());
    String mine = "$.items[?(@.id == '" + pub + "')]";
    assertThat(JsonPath.<java.util.List<Integer>>read(all, mine + ".workoutDays"))
        .containsExactly(1);
    assertThat(JsonPath.<java.util.List<String>>read(all, mine + ".days[*].title"))
        .containsExactly("Upper");
    assertThat(JsonPath.<java.util.List<Integer>>read(all, mine + ".exercises")).containsExactly(2);
    assertThat(JsonPath.<java.util.List<Integer>>read(all, mine + ".sets")).containsExactly(6);
    assertThat(JsonPath.<java.util.List<String>>read(all, mine + ".muscles[*]")).contains("BICEPS");

    mvc.perform(get("/v1/routines/public").param("limit", "1").with(user("reader")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.nextCursor").isNotEmpty());
  }

  @Test
  void showsTheAuthorAndSearchesByNameTakingWildcardsAsText() throws Exception {
    String sub = "author-" + UUID.randomUUID();
    mvc.perform(
            patch("/v1/me")
                .with(user(sub))
                .contentType("application/json")
                .content("{\"displayName\":\"Beto\"}"))
        .andExpect(status().isOk());
    UUID owner =
        jdbc.sql("SELECT id FROM identity_users WHERE auth_subject = :s")
            .param("s", sub)
            .query(UUID.class)
            .single();
    UUID pub = insertRoutine(owner, "PUBLIC", insertPersonalExercise(owner));
    String name = "100%_Fuerza " + pub;
    jdbc.sql("UPDATE routines SET name = :n WHERE id = :id")
        .param("n", name)
        .param("id", pub)
        .update();

    mvc.perform(get("/v1/routines/public").param("q", "100%_fuerza " + pub).with(user("reader")))
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].author").value("Beto"))
        .andExpect(jsonPath("$.items[0].mine").value(false));
    mvc.perform(get("/v1/routines/public").param("q", pub.toString()).with(user(sub)))
        .andExpect(jsonPath("$.items[0].mine").value(true));
    mvc.perform(get("/v1/routines/public").param("q", "1_0%" + pub).with(user("reader")))
        .andExpect(jsonPath("$.items.length()").value(0));
    mvc.perform(get("/v1/routines/public").param("q", "' OR 1=1 --" + pub).with(user("reader")))
        .andExpect(jsonPath("$.items.length()").value(0));
    mvc.perform(get("/v1/routines/public").param("q", "x".repeat(101)).with(user("reader")))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void theAppBringsTwoRoutinesToCopyWithNoAuthorAndEveryExerciseInTheCatalog() throws Exception {
    String list =
        mvc.perform(get("/v1/routines/public").param("q", " días)").with(user("reader")))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[*].workoutDays").value(containsInAnyOrder(4, 6)))
            .andExpect(jsonPath("$.items[0].author").isEmpty())
            .andReturn()
            .getResponse()
            .getContentAsString();
    for (String id : JsonPath.<java.util.List<String>>read(list, "$.items[*].id")) {
      String copy =
          mvc.perform(
                  post("/v1/routines/" + id + "/copy")
                      .header("Idempotency-Key", UUID.randomUUID().toString())
                      .with(user("starter")))
              .andExpect(status().isCreated())
              .andReturn()
              .getResponse()
              .getContentAsString();
      var planned =
          JsonPath.<java.util.List<String>>read(copy, "$.days[*].exercises[*].exerciseId");
      assertThat(planned).hasSizeGreaterThan(20);
      assertThat(
              jdbc.sql(
                      "SELECT count(*) FROM catalog_exercises WHERE scope = 'GLOBAL'"
                          + " AND id = ANY(CAST(:ids AS uuid[]))")
                  .param("ids", planned.toArray(String[]::new))
                  .query(Long.class)
                  .single())
          .isEqualTo(planned.stream().distinct().count());
    }
  }

  @Test
  void rejectsBadLimitAndBadCursor() throws Exception {
    mvc.perform(get("/v1/routines/public").param("limit", "0").with(user("reader")))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    mvc.perform(get("/v1/routines/public").param("cursor", "garbage").with(user("reader")))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void privateRoutineIsNotFoundForOthers() throws Exception {
    UUID owner = author();
    UUID priv = insertRoutine(owner, "PRIVATE", insertPersonalExercise(owner));
    mvc.perform(get("/v1/routines/public/" + priv).with(user("reader")))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("ROUTINE_NOT_FOUND"));
    mvc.perform(
            post("/v1/routines/" + priv + "/copy")
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .with(user("reader")))
        .andExpect(status().isNotFound());
  }

  @Test
  void detailShowsDaysAndExercises() throws Exception {
    UUID owner = author();
    UUID pub = insertRoutine(owner, "PUBLIC", insertPersonalExercise(owner));
    mvc.perform(get("/v1/routines/public/" + pub).with(user("reader")))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.days.length()").value(2))
        .andExpect(jsonPath("$.days[0].exercises.length()").value(2))
        // El ejercicio propio del autor no está en el catálogo de quien mira: viaja con su nombre.
        .andExpect(jsonPath("$.days[0].exercises[0].name").isNotEmpty())
        .andExpect(jsonPath("$.days[0].exercises[0].measure").value("REPS"))
        .andExpect(jsonPath("$.days[0].exercises[1].name").value("My curl"))
        .andExpect(jsonPath("$.days[1].kind").value("REST"));
  }

  @Test
  void copyCreatesIndependentRowsAndIsIdempotent() throws Exception {
    UUID owner = author();
    UUID personal = insertPersonalExercise(owner);
    UUID pub = insertRoutine(owner, "PUBLIC", personal);
    String key = UUID.randomUUID().toString();

    String first =
        mvc.perform(
                post("/v1/routines/" + pub + "/copy")
                    .header("Idempotency-Key", key)
                    .with(user("copier")))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.visibility").value("PRIVATE"))
            .andReturn()
            .getResponse()
            .getContentAsString();
    String second =
        mvc.perform(
                post("/v1/routines/" + pub + "/copy")
                    .header("Idempotency-Key", key)
                    .with(user("copier")))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    assertThat(second).isEqualTo(first);

    UUID copyId = UUID.fromString(JsonPath.read(first, "$.id"));
    assertThat(copyId).isNotEqualTo(pub);
    assertThat(
            jdbc.sql("SELECT count(*) FROM routines WHERE copied_from_id = :id")
                .param("id", pub)
                .query(Long.class)
                .single())
        .isEqualTo(1);
    assertThat(
            jdbc.sql("SELECT CAST(copied_from_id AS text) FROM routines WHERE id = :id")
                .param("id", copyId)
                .query(String.class)
                .single())
        .isEqualTo(pub.toString());

    // El ejercicio personal del autor se clonó para el que copia; el global se conservó.
    var ids = JsonPath.<java.util.List<String>>read(first, "$.days[0].exercises[*].exerciseId");
    assertThat(ids).hasSize(2).doesNotContain(personal.toString());
    long clones =
        jdbc.sql(
                "SELECT count(*) FROM catalog_exercises WHERE scope = 'PERSONAL' AND name = 'My curl'"
                    + " AND id = ANY(CAST(:ids AS uuid[])) AND owner_id <> :author")
            .param("ids", ids.toArray(String[]::new))
            .param("author", owner)
            .query(Long.class)
            .single();
    assertThat(clones).isEqualTo(1);
    assertThat(
            jdbc.sql(
                    "SELECT count(*) FROM catalog_exercise_muscles m JOIN catalog_exercises e ON e.id = m.exercise_id"
                        + " WHERE e.scope = 'PERSONAL' AND e.id = ANY(CAST(:ids AS uuid[]))")
                .param("ids", ids.toArray(String[]::new))
                .query(Long.class)
                .single())
        .isEqualTo(1);
  }

  @Test
  void sameKeyOnAnotherRoutineIsRejected() throws Exception {
    UUID owner = author();
    UUID a = insertRoutine(owner, "PUBLIC", insertPersonalExercise(owner));
    UUID b = insertRoutine(owner, "PUBLIC", insertPersonalExercise(owner));
    String key = UUID.randomUUID().toString();
    mvc.perform(
            post("/v1/routines/" + a + "/copy")
                .header("Idempotency-Key", key)
                .with(user("copier2")))
        .andExpect(status().isCreated());
    mvc.perform(
            post("/v1/routines/" + b + "/copy")
                .header("Idempotency-Key", key)
                .with(user("copier2")))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"));
  }

  @Test
  void copyWithoutKeyIsRejected() throws Exception {
    mvc.perform(post("/v1/routines/" + UUID.randomUUID() + "/copy").with(user("copier3")))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }
}
