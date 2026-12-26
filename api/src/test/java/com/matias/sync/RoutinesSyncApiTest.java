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
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class RoutinesSyncApiTest {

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
    return jdbc.sql(
            "SELECT CAST(id AS text) FROM catalog_exercises WHERE scope = 'GLOBAL' AND archived_at IS NULL LIMIT 1")
        .query(String.class)
        .single();
  }

  private static String day(UUID routine, int dow, String kind) {
    return "{\"routineId\":\"%s\",\"dayOfWeek\":%d,\"kind\":\"%s\"}".formatted(routine, dow, kind);
  }

  private static String routineExercise(UUID day, String exercise, String extra) {
    return "{\"routineDayId\":\"%s\",\"exerciseId\":\"%s\",\"position\":1,\"sets\":3,\"repMin\":8,\"repMax\":12,\"setScheme\":\"STRAIGHT\",\"warmupEnabled\":true%s}"
        .formatted(day, exercise, extra);
  }

  @Test
  void ownRoutineBecomesPublicAndAnotherUserCanCopyIt() throws Exception {
    String author = "author-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID routine = UUID.randomUUID();
    UUID workoutDay = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            author,
            op(
                "routine",
                routine,
                t0,
                "{\"name\":\"Upper Lower\",\"visibility\":\"PUBLIC\",\"isActive\":true}"),
            op("routineDay", workoutDay, t0, day(routine, 1, "WORKOUT")),
            op("routineDay", UUID.randomUUID(), t0, day(routine, 2, "REST")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                routineExercise(workoutDay, exercise, ",\"restSeconds\":150")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                routineExercise(workoutDay, exercise, ",\"restSeconds\":601")))
        .andExpect(jsonPath("$.results[4].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[3].status").value("APPLIED"));

    mvc.perform(get("/v1/routines/public/" + routine).with(user("reader-" + UUID.randomUUID())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.days.length()").value(2))
        .andExpect(jsonPath("$.days[0].exercises[0].restSeconds").value(150))
        .andExpect(jsonPath("$.days[0].exercises[0].backoffPercent").value(10));
    mvc.perform(
            post("/v1/routines/" + routine + "/copy")
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .with(user("copier-" + UUID.randomUUID())))
        .andExpect(status().isCreated());
  }

  @Test
  void rejectsInvalidPlansForeignParentsAndExercisesWithoutStoppingTheRest() throws Exception {
    String sub = "builder-" + UUID.randomUUID();
    String other = "other-" + UUID.randomUUID();
    String exercise = globalExercise();
    UUID routine = UUID.randomUUID();
    UUID dayId = UUID.randomUUID();
    UUID foreignRoutine = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
        other,
        op(
            "routine",
            foreignRoutine,
            t0,
            "{\"name\":\"Theirs\",\"visibility\":\"PRIVATE\",\"isActive\":false}"));
    UUID foreignPersonal = UUID.randomUUID();
    push(
            other,
            op(
                "personalExercise",
                foreignPersonal,
                t0,
                "{\"name\":\"Mine\",\"equipmentType\":\"CABLE\",\"measure\":\"REPS\",\"loadDirection\":\"ADDED\",\"laterality\":\"BILATERAL\",\"muscles\":[{\"muscle\":\"BACK\",\"role\":\"PRIMARY\"}]}"))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));

    push(
            sub,
            op(
                "routine",
                routine,
                t0,
                "{\"name\":\"Mine\",\"visibility\":\"PRIVATE\",\"isActive\":false}"),
            op("routineDay", dayId, t0, day(routine, 1, "WORKOUT")),
            op("routineDay", UUID.randomUUID(), t0, day(foreignRoutine, 3, "WORKOUT")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                routineExercise(dayId, exercise, ",\"repMax\":4")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                routineExercise(dayId, foreignPersonal.toString(), "")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                "{\"routineDayId\":\""
                    + dayId
                    + "\",\"exerciseId\":\""
                    + exercise
                    + "\",\"position\":2,\"sets\":3,\"repMin\":6,\"repMax\":8,\"setScheme\":\"TOP_SET_BACKOFF\",\"backoffPercent\":10,\"warmupEnabled\":false}"))
        .andExpect(jsonPath("$.results[2].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[3].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[4].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[5].status").value("APPLIED"));
  }

  @Test
  void archivedExerciseIsRefusedInNewRoutineRows() throws Exception {
    UUID archived = UUID.randomUUID();
    jdbc.sql(
            "INSERT INTO catalog_exercises (id, scope, name, equipment_type, measure, load_direction, laterality, archived_at)"
                + " VALUES (:id, 'GLOBAL', 'Old lift', 'BARBELL', 'REPS', 'ADDED', 'BILATERAL', now())")
        .param("id", archived)
        .update();
    // La base es compartida: el ejercicio queda completo, como los del catálogo.
    jdbc.sql(
            "INSERT INTO catalog_exercise_muscles (exercise_id, muscle, role)"
                + " VALUES (:id, 'CHEST', 'PRIMARY')")
        .param("id", archived)
        .update();
    String sub = "builder-" + UUID.randomUUID();
    UUID routine = UUID.randomUUID();
    UUID dayId = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op(
                "routine",
                routine,
                t0,
                "{\"name\":\"R\",\"visibility\":\"PRIVATE\",\"isActive\":false}"),
            op("routineDay", dayId, t0, day(routine, 1, "WORKOUT")),
            op(
                "routineExercise",
                UUID.randomUUID(),
                t0,
                routineExercise(dayId, archived.toString(), "")))
        .andExpect(jsonPath("$.results[2].code").value("CATALOG_EXERCISE_ARCHIVED"));
  }

  @Test
  void aBrokenUniqueRuleRejectsOnlyThatOperation() throws Exception {
    String sub = "builder-" + UUID.randomUUID();
    UUID routine = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op(
                "routine",
                routine,
                t0,
                "{\"name\":\"R\",\"visibility\":\"PRIVATE\",\"isActive\":false}"),
            op("routineDay", UUID.randomUUID(), t0, day(routine, 1, "WORKOUT")),
            op("routineDay", UUID.randomUUID(), t0, day(routine, 1, "REST")),
            op("routineDay", UUID.randomUUID(), t0, day(routine, 2, "REST")))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[2].status").value("REJECTED"))
        .andExpect(jsonPath("$.results[2].code").value("SYNC_OPERATION_REJECTED"))
        .andExpect(jsonPath("$.results[3].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT count(*) FROM routines_days WHERE routine_id = :r")
                .param("r", routine)
                .query(Long.class)
                .single())
        .isEqualTo(2);
  }

  @Test
  void weightGoalAndPhasesSync() throws Exception {
    String sub = "body-" + UUID.randomUUID();
    UUID me = owner(sub);
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op("weightGoal", me, t0, "{\"targetKg\":72.5}"),
            op("weightGoal", UUID.randomUUID(), t0, "{\"targetKg\":70}"),
            op(
                "bodyPhase",
                UUID.randomUUID(),
                t0,
                "{\"phase\":\"CUT\",\"startedOn\":\"2026-12-01\"}"),
            op(
                "bodyPhase",
                UUID.randomUUID(),
                t0,
                "{\"phase\":\"BULK\",\"startedOn\":\"2026-12-02\"}"),
            op(
                "bodyPhase",
                UUID.randomUUID(),
                t0,
                "{\"phase\":\"NOPE\",\"startedOn\":\"2026-12-02\"}"))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[3].code").value("SYNC_OPERATION_REJECTED"))
        .andExpect(jsonPath("$.results[4].code").value("VALIDATION_FAILED"));
    push(sub, op("weightGoal", me, t0.plusSeconds(10), "{\"targetKg\":71}"))
        .andExpect(status().isOk());
    assertThat(
            jdbc.sql("SELECT target_kg FROM body_goals WHERE owner_id = :o")
                .param("o", me)
                .query(java.math.BigDecimal.class)
                .single()
                .doubleValue())
        .isEqualTo(71.0);
  }

  @Test
  void profileSettingsAreOnePerPersonAndValidated() throws Exception {
    String sub = "settings-" + UUID.randomUUID();
    UUID me = owner(sub);
    Instant t0 = Instant.now().minusSeconds(60);
    String good =
        "{\"sex\":\"FEMALE\",\"level\":null,\"trainingSince\":\"2024-03\",\"cutKg\":0.3,\"maintainKg\":null,\"bulkFromKg\":0.1,\"bulkToKg\":0.2}";
    push(
            sub,
            op("profileSettings", me, t0, good),
            op("profileSettings", UUID.randomUUID(), t0, good),
            op("profileSettings", me, t0, good.replace("FEMALE", "OTHER")),
            op("profileSettings", me, t0, good.replace("2024-03", "2999-01")),
            op("profileSettings", me, t0, good.replace("0.2}", "null}")),
            op("profileSettings", me, t0, good.replace("0.3", "50")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[2].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[3].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[4].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[5].code").value("VALIDATION_FAILED"));
    push(sub, op("profileSettings", me, t0.plusSeconds(5), good.replace("FEMALE", "MALE")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT sex || training_since FROM body_profile_settings WHERE owner_id = :o")
                .param("o", me)
                .query(String.class)
                .single())
        .isEqualTo("MALE2024-03");
  }

  @Test
  void personalExerciseIsPrivateToItsOwner() throws Exception {
    String sub = "owner-" + UUID.randomUUID();
    UUID id = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    String payload =
        "{\"name\":\"Cable row\",\"equipmentType\":\"CABLE\",\"measure\":\"REPS\",\"loadDirection\":\"ADDED\",\"laterality\":\"BILATERAL\",\"muscles\":[{\"muscle\":\"BACK\",\"role\":\"PRIMARY\"},{\"muscle\":\"BICEPS\",\"role\":\"SECONDARY\"}]}";
    push(sub, op("personalExercise", id, t0, payload))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    // Un segundo envío con otros músculos reemplaza los anteriores.
    push(
            sub,
            op(
                "personalExercise",
                id,
                t0.plusSeconds(5),
                payload.replace(",{\"muscle\":\"BICEPS\",\"role\":\"SECONDARY\"}", "")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT count(*) FROM catalog_exercise_muscles WHERE exercise_id = :id")
                .param("id", id)
                .query(Long.class)
                .single())
        .isEqualTo(1);
    // Otro usuario no puede tocar ese id (ni uno global).
    String thief = "thief-" + UUID.randomUUID();
    push(thief, op("personalExercise", id, t0.plusSeconds(20), payload))
        .andExpect(jsonPath("$.results[0].code").value("RESOURCE_NOT_FOUND"));
    push(
            thief,
            op("personalExercise", UUID.fromString(globalExercise()), t0.plusSeconds(20), payload))
        .andExpect(jsonPath("$.results[0].code").value("RESOURCE_NOT_FOUND"));
  }

  @Test
  void onlyTheMostRecentlyActivatedRoutineStaysActive() throws Exception {
    String sub = "several-" + UUID.randomUUID();
    UUID owner = owner(sub);
    UUID first = UUID.randomUUID();
    UUID second = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    String active = "{\"name\":\"R\",\"visibility\":\"PRIVATE\",\"isActive\":true}";

    push(sub, op("routine", first, t0, active)).andExpect(status().isOk());
    push(sub, op("routine", second, t0.plusSeconds(10), active)).andExpect(status().isOk());
    assertThat(activeRoutines(owner)).containsExactly(second.toString());

    // Un dispositivo que estuvo sin conexión activó la primera antes: llega tarde y no gana.
    push(sub, op("routine", first, t0.plusSeconds(5), active)).andExpect(status().isOk());
    assertThat(activeRoutines(owner)).containsExactly(second.toString());
  }

  private java.util.List<String> activeRoutines(UUID owner) {
    return jdbc.sql(
            "SELECT CAST(id AS text) FROM routines WHERE owner_id = :o AND is_active AND deleted_at IS NULL")
        .param("o", owner)
        .query(String.class)
        .list();
  }
}
