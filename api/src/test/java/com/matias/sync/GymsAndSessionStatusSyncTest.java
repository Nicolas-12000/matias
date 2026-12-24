// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import com.matias.TestcontainersConfiguration;
import java.time.Instant;
import java.util.List;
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

/**
 * Gimnasios, perfiles de equipo, estado de la sesión y aproximaciones por sync (AGENTS.md §2, §5,
 * §7).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class GymsAndSessionStatusSyncTest {

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static String op(String entity, UUID id, Instant at, String payload) {
    return """
    {"opId":"%s","entity":"%s","action":"UPSERT","entityId":"%s","clientUpdatedAt":"%s","payload":%s}
    """
        .formatted(UUID.randomUUID(), entity, id, at, payload);
  }

  private static String del(String entity, UUID id, Instant at) {
    return """
    {"opId":"%s","entity":"%s","action":"DELETE","entityId":"%s","clientUpdatedAt":"%s"}
    """
        .formatted(UUID.randomUUID(), entity, id, at);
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

  private String exercise() {
    return jdbc.sql("SELECT CAST(id AS text) FROM catalog_exercises WHERE scope = 'GLOBAL' LIMIT 1")
        .query(String.class)
        .single();
  }

  private static String gym(String name, boolean isDefault) {
    return "{\"name\":\"%s\",\"unit\":\"KG\",\"isDefault\":%s}".formatted(name, isDefault);
  }

  private static String barbell(UUID gym, String bar, String plates) {
    return "{\"gymId\":\"%s\",\"equipmentType\":\"BARBELL\",\"unit\":\"KG\",\"barWeight\":%s,\"plates\":%s}"
        .formatted(gym, bar, plates);
  }

  private static String session(Instant start, String status, String extra) {
    return "{\"localDate\":\"2026-12-21\",\"startedAt\":\"%s\",\"status\":\"%s\"%s}"
        .formatted(start, status, extra);
  }

  private static String set(UUID session, String exercise, int n, boolean warmup, Instant at) {
    return "{\"sessionId\":\"%s\",\"exerciseId\":\"%s\",\"setNumber\":%d,\"isWarmup\":%s,\"weight\":40,\"reps\":8,\"performedAt\":\"%s\"}"
        .formatted(session, exercise, n, warmup, at);
  }

  private List<String> plates(UUID profile) {
    return jdbc.sql(
            "SELECT CAST(v.value AS text) AS shown FROM training_equipment_profile_values v"
                + " WHERE v.profile_id = :p AND v.kind = 'PLATE' ORDER BY v.value")
        .param("p", profile)
        .query(String.class)
        .list();
  }

  @Test
  void storesAGymAndItsEquipmentProfileAsChildRows() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID profile = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op("gym", gym, t0, gym("Mi gimnasio", true)),
            op("equipmentProfile", profile, t0, barbell(gym, "20", "[2.5, 5, 10, 1.25]")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    assertThat(plates(profile)).containsExactly("1.25", "2.50", "5.00", "10.00");
  }

  @Test
  void aNewerProfileReplacesItsValuesAndAnOlderOneIsIgnored() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID profile = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
        sub,
        op("gym", gym, t0, gym("Mi gimnasio", true)),
        op("equipmentProfile", profile, t0, barbell(gym, "20", "[2.5, 5]")));
    push(sub, op("equipmentProfile", profile, t0.plusSeconds(10), barbell(gym, "15", "[5, 20]")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(plates(profile)).containsExactly("5.00", "20.00");
    push(sub, op("equipmentProfile", profile, t0.minusSeconds(30), barbell(gym, "20", "[1.25]")));
    assertThat(plates(profile)).containsExactly("5.00", "20.00");
  }

  @Test
  void theBarsOfAGymAreKeptWhenAnOlderAppDoesNotSendThem() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID profile = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    String withBars =
        barbell(gym, "20", "[5]").replace("\"plates\"", "\"bars\":[20,10,0],\"plates\"");
    push(
            sub,
            op("gym", gym, t0, gym("Mi gimnasio", true)),
            op("equipmentProfile", profile, t0, withBars))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    push(sub, op("equipmentProfile", profile, t0.plusSeconds(5), barbell(gym, "20", "[5]")));
    mvc.perform(get("/v1/sync/pull").with(user(sub)))
        .andExpect(
            jsonPath("$.changes[?(@.entity=='equipmentProfile')].data.bars.length()").value(3));
    push(
            sub,
            op(
                "equipmentProfile",
                profile,
                t0.plusSeconds(9),
                withBars.replace("[20,10,0]", "[51]")))
        .andExpect(jsonPath("$.results[0].code").value("VALIDATION_FAILED"));
  }

  @Test
  void rejectsValuesOutsideTheAllowedRanges() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op("gym", gym, t0, gym("Mi gimnasio", true)),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "20", "[0]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "20", "[150]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "20", "[2.5, 2.5]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "20", "[1.255]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "60", "[5]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(UUID.randomUUID(), "20", "[5]")),
            op("equipmentProfile", UUID.randomUUID(), t0, barbell(gym, "0", "[0.25, 100]")))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[2].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[3].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[4].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[5].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[6].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[7].status").value("APPLIED"));
  }

  @Test
  void aSessionKeepsItsStatusReasonAndGym() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID s = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(600);
    push(
            sub,
            op("gym", gym, t0, gym("Viaje", false)),
            op(
                "workoutSession",
                s,
                t0,
                session(
                    t0,
                    "INCOMPLETE",
                    ",\"finishedAt\":\"%s\",\"incompleteReason\":\"FATIGUE\",\"gymId\":\"%s\""
                        .formatted(t0.plusSeconds(60), gym))))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    assertThat(
            jdbc.sql(
                    "SELECT status || '/' || incomplete_reason FROM training_sessions WHERE id = :i")
                .param("i", s)
                .query(String.class)
                .single())
        .isEqualTo("INCOMPLETE/FATIGUE");
  }

  @Test
  void rejectsAnUnknownStatusOrAForeignGym() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
            sub,
            op("workoutSession", UUID.randomUUID(), t0, session(t0, "PAUSED", "")),
            op(
                "workoutSession",
                UUID.randomUUID(),
                t0,
                session(t0, "IN_PROGRESS", ",\"gymId\":\"" + UUID.randomUUID() + "\"")),
            op(
                "workoutSession",
                UUID.randomUUID(),
                t0,
                session(t0, "IN_PROGRESS", ",\"incompleteReason\":\"FATIGUE\"")))
        .andExpect(jsonPath("$.results[0].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[1].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[2].code").value("VALIDATION_FAILED"));
  }

  @Test
  void warmUpAndWorkingSetsWithTheSameNumberAreDifferentRows() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID s = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(600);
    String ex = exercise();
    push(
            sub,
            op("workoutSession", s, t0, session(t0, "IN_PROGRESS", "")),
            op("setEntry", UUID.randomUUID(), t0, set(s, ex, 1, true, t0)),
            op("setEntry", UUID.randomUUID(), t0, set(s, ex, 1, false, t0)),
            op("setEntry", UUID.randomUUID(), t0.plusSeconds(5), set(s, ex, 1, false, t0)))
        .andExpect(jsonPath("$.results[3].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT count(*) FROM training_set_entries WHERE session_id = :s")
                .param("s", s)
                .query(Long.class)
                .single())
        .isEqualTo(2);
  }

  @Test
  void aSecondOpenSessionClosesTheOlderOneAtItsLastSet() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID older = UUID.randomUUID();
    UUID newer = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(7200);
    Instant lastSet = t0.plusSeconds(300);
    String ex = exercise();
    push(
        sub,
        op("workoutSession", older, t0, session(t0, "IN_PROGRESS", "")),
        op("setEntry", UUID.randomUUID(), t0, set(older, ex, 1, false, t0.plusSeconds(100))),
        op("setEntry", UUID.randomUUID(), t0, set(older, ex, 2, false, lastSet)));
    Instant t1 = t0.plusSeconds(1800);
    push(sub, op("workoutSession", newer, t1, session(t1, "IN_PROGRESS", "")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT status FROM training_sessions WHERE id = :i")
                .param("i", older)
                .query(String.class)
                .single())
        .isEqualTo("AUTO_CLOSED");
    assertThat(
            jdbc.sql("SELECT finished_at FROM training_sessions WHERE id = :i")
                .param("i", older)
                .query(java.sql.Timestamp.class)
                .single()
                .toInstant()
                .toEpochMilli())
        .isEqualTo(lastSet.toEpochMilli());
    assertThat(
            jdbc.sql("SELECT count(*) FROM training_set_entries WHERE session_id = :i")
                .param("i", older)
                .query(Long.class)
                .single())
        .isEqualTo(2);
  }

  @Test
  void theOlderOpenSessionArrivingLaterIsTheOneClosed() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID older = UUID.randomUUID();
    UUID newer = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(7200);
    push(
        sub,
        op(
            "workoutSession",
            newer,
            t0.plusSeconds(1800),
            session(t0.plusSeconds(1800), "IN_PROGRESS", "")));
    push(sub, op("workoutSession", older, t0, session(t0, "IN_PROGRESS", "")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT status FROM training_sessions WHERE id = :i")
                .param("i", older)
                .query(String.class)
                .single())
        .isEqualTo("AUTO_CLOSED");
    assertThat(
            jdbc.sql("SELECT status FROM training_sessions WHERE id = :i")
                .param("i", newer)
                .query(String.class)
                .single())
        .isEqualTo("IN_PROGRESS");
  }

  @Test
  void pullReturnsGymsProfilesAndTheNewSessionFields() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID profile = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
        sub,
        op("gym", gym, t0, gym("Mi gimnasio", true)),
        op("equipmentProfile", profile, t0, barbell(gym, "20", "[5, 2.5]")));
    mvc.perform(get("/v1/sync/pull").with(user(sub)))
        .andExpect(jsonPath("$.changes[?(@.entity=='gym')].data.name").value("Mi gimnasio"))
        .andExpect(jsonPath("$.changes[?(@.entity=='gym')].data.isDefault").value(true))
        .andExpect(jsonPath("$.changes[?(@.entity=='equipmentProfile')].data.plates[0]").value(2.5))
        .andExpect(
            jsonPath("$.changes[?(@.entity=='equipmentProfile')].data.barWeight").value(20.0));
  }

  @Test
  void deletingAccountRemovesGymsAndProfiles() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    UUID profile = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(
        sub,
        op("gym", gym, t0, gym("Mi gimnasio", true)),
        op("equipmentProfile", profile, t0, barbell(gym, "20", "[5]")));
    UUID owner = owner(sub);
    mvc.perform(delete("/v1/me").with(user(sub)));
    assertThat(
            jdbc.sql("SELECT count(*) FROM training_gyms WHERE owner_id = :o")
                .param("o", owner)
                .query(Long.class)
                .single())
        .isZero();
    assertThat(plates(profile)).isEmpty();
  }

  @Test
  void deletingAGymLeavesATombstone() throws Exception {
    String sub = "gym-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(sub, op("gym", gym, t0, gym("Viaje", false)));
    push(sub, del("gym", gym, t0.plusSeconds(5)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT deleted_at IS NOT NULL FROM training_gyms WHERE id = :i")
                .param("i", gym)
                .query(Boolean.class)
                .single())
        .isTrue();
  }

  private UUID sessionFor(String sub, Instant t0) throws Exception {
    UUID session = UUID.randomUUID();
    push(sub, op("workoutSession", session, t0, session(t0, "IN_PROGRESS", "")));
    return session;
  }

  private String setWith(
      UUID session, String exercise, String unitJson, String weight, Instant at) {
    return "{\"sessionId\":\"%s\",\"exerciseId\":\"%s\",\"setNumber\":1,%s\"weight\":%s,\"reps\":8,\"performedAt\":\"%s\"}"
        .formatted(session, exercise, unitJson, weight, at);
  }

  private String weightKgOf(UUID set) {
    return jdbc.sql(
            "SELECT CAST(round(weight_kg, 1) AS text) FROM training_set_entries WHERE id = :id")
        .param("id", set)
        .query(String.class)
        .single();
  }

  @Test
  void aSetKeepsItsOriginalUnitAndDerivesKilograms() throws Exception {
    String sub = "unit-" + UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    UUID session = sessionFor(sub, t0);
    UUID lb = UUID.randomUUID();
    UUID kg = UUID.randomUUID();
    String exercise = exercise();
    push(
            sub,
            op("setEntry", lb, t0, setWith(session, exercise, "\"unit\":\"LB\",", "135", t0)),
            op(
                "setEntry",
                kg,
                t0,
                setWith(session, exercise, "", "60", t0.plusSeconds(1))
                    .replace("\"setNumber\":1", "\"setNumber\":2")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    assertThat(weightKgOf(lb)).isEqualTo("61.2");
    assertThat(weightKgOf(kg)).isEqualTo("60.0");
    assertThat(
            jdbc.sql("SELECT unit FROM training_set_entries WHERE id = :id")
                .param("id", lb)
                .query(String.class)
                .single())
        .isEqualTo("LB");
  }

  @Test
  void aSetWithAnUnknownUnitIsRejected() throws Exception {
    String sub = "unit-" + UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    UUID session = sessionFor(sub, t0);
    push(
            sub,
            op(
                "setEntry",
                UUID.randomUUID(),
                t0,
                setWith(session, exercise(), "\"unit\":\"STONE\",", "10", t0)))
        .andExpect(jsonPath("$.results[0].status").value("REJECTED"));
  }

  @Test
  void anExerciseUnitIsStoredPerGymAndNeedsNoIncrement() throws Exception {
    String sub = "unit-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    String exercise = exercise();
    UUID perGym = UUID.randomUUID();
    UUID standard = UUID.randomUUID();
    push(
            sub,
            op("gym", gym, t0, gym("Viaje", false)),
            op(
                "exerciseSettings",
                perGym,
                t0,
                "{\"exerciseId\":\"%s\",\"gymId\":\"%s\",\"unit\":\"LB\"}"
                    .formatted(exercise, gym)),
            op(
                "exerciseSettings",
                standard,
                t0,
                "{\"exerciseId\":\"%s\",\"increment\":2.5}".formatted(exercise)))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT unit FROM training_exercise_settings WHERE id = :id")
                .param("id", perGym)
                .query(String.class)
                .single())
        .isEqualTo("LB");
    assertThat(
            jdbc.sql("SELECT unit FROM training_exercise_settings WHERE id = :id")
                .param("id", standard)
                .query(String.class)
                .single())
        .isEqualTo("KG");
  }

  @Test
  void anExerciseRemembersItsOwnBarWithinLimits() throws Exception {
    String sub = "bar-" + UUID.randomUUID();
    String exercise = exercise();
    UUID id = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    String settings = "{\"exerciseId\":\"%s\",\"unit\":\"KG\",\"barWeight\":%s}";
    push(
            sub,
            op("exerciseSettings", id, t0, settings.formatted(exercise, "10")),
            op("exerciseSettings", UUID.randomUUID(), t0, settings.formatted(exercise, "51")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"));
    assertThat(
            jdbc.sql("SELECT bar_weight FROM training_exercise_settings WHERE id = :id")
                .param("id", id)
                .query(java.math.BigDecimal.class)
                .single())
        .isEqualByComparingTo("10");
  }

  @Test
  void aGymKeepsABarbellProfileInEachUnit() throws Exception {
    String sub = "unit-" + UUID.randomUUID();
    UUID gym = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    UUID inKg = UUID.randomUUID();
    UUID inLb = UUID.randomUUID();
    push(
            sub,
            op("gym", gym, t0, gym("Mi gimnasio", true)),
            op("equipmentProfile", inKg, t0, barbell(gym, "20", "[2.5, 5]")),
            op(
                "equipmentProfile",
                inLb,
                t0,
                barbell(gym, "45", "[2.5, 5, 10]").replace("\"KG\"", "\"LB\"")))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"))
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"));
    assertThat(plates(inKg)).containsExactly("2.50", "5.00");
    assertThat(plates(inLb)).containsExactly("2.50", "5.00", "10.00");
  }
}
