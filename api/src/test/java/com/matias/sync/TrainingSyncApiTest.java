// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.matias.TestcontainersConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class TrainingSyncApiTest {

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static String op(String entity, UUID entityId, Instant at, String payload) {
    return """
    {"opId":"%s","entity":"%s","action":"UPSERT","entityId":"%s","clientUpdatedAt":"%s","payload":%s}
    """
        .formatted(UUID.randomUUID(), entity, entityId, at, payload);
  }

  private static String del(String entity, UUID entityId, Instant at) {
    return """
    {"opId":"%s","entity":"%s","action":"DELETE","entityId":"%s","clientUpdatedAt":"%s"}
    """
        .formatted(UUID.randomUUID(), entity, entityId, at);
  }

  private ResultActions push(String sub, String... ops) throws Exception {
    return mvc.perform(
        post("/v1/sync/push")
            .with(user(sub))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"operations\":[" + String.join(",", ops) + "]}"));
  }

  private UUID owner(String sub) throws Exception {
    mvc.perform(get("/v1/me").with(user(sub)));
    return jdbc.sql("SELECT id FROM identity_users WHERE auth_subject = :s")
        .param("s", sub)
        .query(UUID.class)
        .single();
  }

  private String globalExercise() {
    return jdbc.sql("SELECT CAST(id AS text) FROM catalog_exercises WHERE scope = 'GLOBAL' LIMIT 1")
        .query(String.class)
        .single();
  }

  private static String session(Instant at) {
    return "{\"localDate\":\"2026-12-10\",\"startedAt\":\"" + at + "\"}";
  }

  private static String set(
      UUID session, String exercise, int number, String side, String weight, String measure) {
    return "{\"sessionId\":\"%s\",\"exerciseId\":\"%s\",\"setNumber\":%d,%s\"weight\":%s,%s,\"performedAt\":\"%s\"}"
        .formatted(
            session,
            exercise,
            number,
            side == null ? "" : "\"side\":\"" + side + "\",",
            weight,
            measure,
            Instant.now());
  }

  private long count(String sql, UUID owner) {
    return jdbc.sql(sql).param("o", owner).query(Long.class).single();
  }

  @Test
  void recordsSetsAndAnotherDeviceSameSetUpdatesTheSameRow() throws Exception {
    String sub = "trainer-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID session = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(120);
    push(
            sub,
            op("workoutSession", session, t0, session(t0)),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 1, null, "80", "\"reps\":10")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    // Otro dispositivo registra la misma serie con otro id y más tarde: es la misma serie.
    push(
            sub,
            op(
                "setEntry",
                UUID.randomUUID(),
                t0.plusSeconds(30),
                set(session, exercise, 1, null, "82.5", "\"reps\":9")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    UUID owner = owner(sub);
    assertThat(
            count(
                "SELECT count(*) FROM training_set_entries WHERE owner_id = :o AND deleted_at IS NULL",
                owner))
        .isEqualTo(1);
    assertThat(
            jdbc.sql("SELECT weight FROM training_set_entries WHERE owner_id = :o")
                .param("o", owner)
                .query(java.math.BigDecimal.class)
                .single()
                .doubleValue())
        .isEqualTo(82.5);
  }

  @Test
  void leftAndRightAreDifferentSetsAndTimedSetsUseSeconds() throws Exception {
    String sub = "trainer-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID session = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(120);
    push(
            sub,
            op("workoutSession", session, t0, session(t0)),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 1, "LEFT", "20", "\"reps\":10")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 1, "RIGHT", "20", "\"reps\":9")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 2, null, "0", "\"durationSeconds\":45")))
        .andExpect(jsonPath("$.results[3].status").value("APPLIED"));
    assertThat(count("SELECT count(*) FROM training_set_entries WHERE owner_id = :o", owner(sub)))
        .isEqualTo(3);
  }

  @Test
  void setsAndSettingsFollowTheOwnVersionOfACatalogExercise() throws Exception {
    String sub = "trainer-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID version = UUID.randomUUID();
    UUID session = UUID.randomUUID();
    UUID set = UUID.randomUUID();
    UUID settings = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(120);
    String own = "{\"exerciseId\":\"%s\",\"unit\":\"LB\",\"increment\":5}";
    push(
        sub,
        op("workoutSession", session, t0, session(t0)),
        op("setEntry", set, t0, set(session, exercise, 1, null, "80", "\"reps\":10")),
        op("exerciseSettings", settings, t0, own.formatted(exercise)));
    push(
            sub,
            op(
                "personalExercise",
                version,
                t0.plusSeconds(30),
                "{\"name\":\"My press\",\"equipmentType\":\"MACHINE\",\"measure\":\"REPS\",\"loadDirection\":\"ADDED\",\"laterality\":\"BILATERAL\",\"muscles\":[{\"muscle\":\"CHEST\",\"role\":\"PRIMARY\"}]}"),
            op(
                "setEntry",
                set,
                t0.plusSeconds(30),
                set(session, version.toString(), 1, null, "80", "\"reps\":10")),
            op("exerciseSettings", settings, t0.plusSeconds(30), own.formatted(version)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"));
    for (String table : new String[] {"training_set_entries", "training_exercise_settings"}) {
      assertThat(
              jdbc.sql(
                      "SELECT exercise_id FROM "
                          + table
                          + " WHERE owner_id = :o AND deleted_at IS NULL")
                  .param("o", owner(sub))
                  .query(UUID.class)
                  .list())
          .containsExactly(version);
    }
  }

  @Test
  void rejectsBadSetsWithoutStoppingTheRest() throws Exception {
    String sub = "trainer-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID session = UUID.randomUUID();
    UUID foreignSession = UUID.randomUUID();
    String other = "other-" + UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(120);
    push(other, op("workoutSession", foreignSession, t0, session(t0))).andExpect(status().isOk());
    push(
            sub,
            op("workoutSession", session, t0, session(t0)),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 1, null, "80", "\"reps\":10,\"durationSeconds\":5")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(foreignSession, exercise, 1, null, "80", "\"reps\":10")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, UUID.randomUUID().toString(), 1, null, "80", "\"reps\":10")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 2, null, "-1", "\"reps\":10")),
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                set(session, exercise, 3, null, "80", "\"reps\":8")))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[2].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[3].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[4].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[5].status").value("APPLIED"));
    assertThat(count("SELECT count(*) FROM training_set_entries WHERE owner_id = :o", owner(sub)))
        .isEqualTo(1);
  }

  @Test
  void deleteLeavesTombstoneAndPeriodsAndSettingsWork() throws Exception {
    String sub = "trainer-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID session = UUID.randomUUID();
    UUID setId = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(120);
    push(
            sub,
            op("workoutSession", session, t0, session(t0)),
            op("setEntry", setId, t0, set(session, exercise, 1, null, "80", "\"reps\":10")),
            op(
                "deloadPeriod",
                UUID.randomUUID(),
                t0,
                "{\"startsOn\":\"2026-12-14\",\"endsOn\":\"2026-12-20\"}"),
            op(
                "pausePeriod",
                UUID.randomUUID(),
                t0,
                "{\"startsOn\":\"2026-12-21\",\"endsOn\":\"2026-12-25\",\"reason\":\"TRAVEL\"}"),
            op(
                "exerciseSettings",
                UUID.randomUUID(),
                t0,
                "{\"exerciseId\":\"" + exercise + "\",\"increment\":2.5}"),
            op(
                "pausePeriod",
                UUID.randomUUID(),
                t0,
                "{\"startsOn\":\"2026-12-21\",\"endsOn\":\"2026-12-25\",\"reason\":\"BORED\"}"),
            op(
                "deloadPeriod",
                UUID.randomUUID(),
                t0,
                "{\"startsOn\":\"2026-12-20\",\"endsOn\":\"2026-12-14\"}"))
        .andExpect(jsonPath("$.results[4].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[5].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[6].code").value("VALIDATION_FAILED"));
    push(sub, del("setEntry", setId, t0.plusSeconds(10)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    UUID owner = owner(sub);
    assertThat(
            count(
                "SELECT count(*) FROM training_set_entries WHERE owner_id = :o AND deleted_at IS NULL",
                owner))
        .isZero();
    assertThat(
            count(
                "SELECT count(*) FROM training_set_entries WHERE owner_id = :o AND deleted_at IS NOT NULL",
                owner))
        .isEqualTo(1);
    assertThat(count("SELECT count(*) FROM training_deload_periods WHERE owner_id = :o", owner))
        .isEqualTo(1);
    assertThat(count("SELECT count(*) FROM training_pause_periods WHERE owner_id = :o", owner))
        .isEqualTo(1);
    assertThat(count("SELECT count(*) FROM training_exercise_settings WHERE owner_id = :o", owner))
        .isEqualTo(1);
  }

  @Test
  void theReasonOfAPauseIsNeverKept() throws Exception {
    String sub = "paused-" + UUID.randomUUID();
    UUID pause = UUID.randomUUID();
    String body = "{\"startsOn\":\"2026-12-21\",\"endsOn\":\"2026-12-25\",\"reason\":\"ILLNESS\"}";
    push(sub, op("pausePeriod", pause, Instant.now(), body))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(reasonOf(pause)).isEqualTo("OTHER");
  }

  @ParameterizedTest
  @ValueSource(strings = {"postgres", "dsql"})
  void theMigrationForgetsTheReasonsAlreadyStored(String dialect) throws Exception {
    UUID owner = owner("old-pause-" + UUID.randomUUID());
    UUID pause = UUID.randomUUID();
    jdbc.sql(
            """
            INSERT INTO training_pause_periods
                (id, owner_id, starts_on, ends_on, reason, client_updated_at, updated_at)
            VALUES (:id, :owner, '2026-12-01', '2026-12-05', 'ILLNESS', '2026-12-01', '2026-12-01')
            """)
        .param("id", pause)
        .param("owner", owner)
        .update();
    String migration =
        "db/migration/training/" + dialect + "/V408__training_forget_pause_reasons.sql";
    jdbc.sql(new ClassPathResource(migration).getContentAsString(StandardCharsets.UTF_8)).update();
    assertThat(reasonOf(pause)).isEqualTo("OTHER");
    // Con otra fecha en el servidor, los celulares que ya lo tenían lo reciben de nuevo.
    assertThat(
            count(
                "SELECT count(*) FROM training_pause_periods WHERE owner_id = :o AND updated_at > '2026-12-02'",
                owner))
        .isEqualTo(1);
  }

  private String reasonOf(UUID pause) {
    return jdbc.sql("SELECT reason FROM training_pause_periods WHERE id = :id")
        .param("id", pause)
        .query(String.class)
        .single();
  }
}
