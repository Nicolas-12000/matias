// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.matias.TestcontainersConfiguration;
import com.matias.shared.jobs.ScheduledJob;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** REQ-COACH: vínculos entre cuentas, permisos de un entrenador y auditoría de lo que cambia. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(
    properties = {
      "matias.consent.current-version=",
      "matias.guard.burst-per-ten-seconds=10000",
      "matias.guard.failures-per-minute=10000"
    })
@AutoConfigureMockMvc
class CoachingApiTest {

  private static final String VERSION = "{\"authorizationVersion\":\"2026-12\"}";
  private static final String PUBLIC_ROUTINE =
      "{\"name\":\"%s\",\"visibility\":\"PUBLIC\",\"isActive\":true}";
  private static final String PRIVATE_ROUTINE =
      "{\"name\":\"%s\",\"visibility\":\"PRIVATE\",\"isActive\":true}";

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  @Autowired List<ScheduledJob> jobs;

  private String athlete;
  private String coach;

  @BeforeEach
  void people() throws Exception {
    athlete = person("Ana");
    coach = person("Leo");
  }

  private String person(String name) throws Exception {
    String sub = name + "-" + UUID.randomUUID();
    mvc.perform(json(patch("/v1/me"), sub, "{\"displayName\":\"" + name + "\"}"))
        .andExpect(status().isOk());
    return sub;
  }

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static MockHttpServletRequestBuilder json(
      MockHttpServletRequestBuilder request, String sub, String body) {
    return request
        .with(user(sub))
        .header("Idempotency-Key", UUID.randomUUID().toString())
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
  }

  private static String read(ResultActions result, String path) throws Exception {
    return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path).toString();
  }

  private UUID id(String sub) {
    return jdbc.sql("SELECT id FROM identity_users WHERE auth_subject = :s")
        .param("s", sub)
        .query(UUID.class)
        .single();
  }

  private String code(String sub) throws Exception {
    return read(
        mvc.perform(json(post("/v1/coaching/invite-code"), sub, ""))
            .andExpect(status().isCreated()),
        "$.code");
  }

  private ResultActions redeem(String sub, String code) throws Exception {
    return mvc.perform(json(post("/v1/coaching/links"), sub, "{\"code\":\"" + code + "\"}"));
  }

  private String request(String athlete, String coach) throws Exception {
    return read(redeem(coach, code(athlete)).andExpect(status().isCreated()), "$.id");
  }

  private ResultActions accept(String sub, String link) throws Exception {
    return mvc.perform(json(post("/v1/coaching/links/{id}/accept", link), sub, VERSION));
  }

  private String link(String athlete, String coach) throws Exception {
    String link = request(athlete, coach);
    accept(athlete, link).andExpect(status().isNoContent());
    return link;
  }

  private ResultActions end(String sub, String link) throws Exception {
    return mvc.perform(delete("/v1/coaching/links/{id}", link).with(user(sub)));
  }

  private ResultActions pull(String sub, String athlete) throws Exception {
    return mvc.perform(get("/v1/coaching/athletes/{id}/sync/pull", id(athlete)).with(user(sub)));
  }

  private static String op(String entity, UUID id, String action, String payload) {
    return """
    {"opId":"%s","entity":"%s","action":"%s","entityId":"%s","clientUpdatedAt":"%s","payload":%s}
    """
        .formatted(UUID.randomUUID(), entity, action, id, Instant.now(), payload);
  }

  private ResultActions own(String sub, String... ops) throws Exception {
    return mvc.perform(
            json(post("/v1/sync/push"), sub, "{\"operations\":[" + String.join(",", ops) + "]}"))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
  }

  private ResultActions edit(String sub, String athlete, String... ops) throws Exception {
    return mvc.perform(
        json(
            post("/v1/coaching/athletes/{id}/sync/push", id(athlete)),
            sub,
            "{\"operations\":[" + String.join(",", ops) + "]}"));
  }

  private ResultActions changes(String sub) throws Exception {
    return mvc.perform(get("/v1/coaching/changes").with(user(sub))).andExpect(status().isOk());
  }

  @Test
  void aCodeCreatesARequestThatOnlyTheAthleteCanAccept() throws Exception {
    String code = code(athlete);
    assertThat(code).matches("[0-9A-HJKMNP-TV-Z]{8}");
    // Como lo escribiría una persona: minúsculas, guion y espacios.
    String typed = " " + code.substring(0, 4).toLowerCase() + "-" + code.substring(4) + " ";
    ResultActions redeemed = redeem(coach, typed);
    redeemed
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.role").value("COACH"))
        .andExpect(jsonPath("$.personName").value("Ana"))
        .andExpect(jsonPath("$.status").value("PENDING"));
    String link = read(redeemed, "$.id");

    pull(coach, athlete).andExpect(jsonPath("$.code").value("COACH_LINK_NOT_ACTIVE"));
    accept(coach, link).andExpect(status().isNotFound());
    mvc.perform(
            json(
                post("/v1/coaching/links/{id}/accept", link),
                athlete,
                "{\"authorizationVersion\":\"otra\"}"))
        .andExpect(status().isUnprocessableContent());
    accept(athlete, link).andExpect(status().isNoContent());
    accept(athlete, link).andExpect(status().isNoContent());

    mvc.perform(get("/v1/coaching/links").with(user(athlete)))
        .andExpect(jsonPath("$.links.length()").value(1))
        .andExpect(jsonPath("$.links[0].role").value("ATHLETE"))
        .andExpect(jsonPath("$.links[0].personName").value("Leo"))
        .andExpect(jsonPath("$.links[0].status").value("ACTIVE"))
        .andExpect(jsonPath("$.links[0].acceptedAt").isNotEmpty());
    pull(coach, athlete).andExpect(status().isOk());
  }

  @Test
  void aCodeWorksOnceAndANewOneReplacesTheOld() throws Exception {
    String old = code(athlete);
    String current = code(athlete);
    redeem(coach, old).andExpect(jsonPath("$.code").value("COACH_CODE_INVALID"));
    redeem(athlete, current).andExpect(jsonPath("$.code").value("COACH_CODE_INVALID"));
    redeem(coach, current).andExpect(status().isCreated());
    redeem(person("Otro"), current).andExpect(status().isNotFound());

    String expired = code(athlete);
    jdbc.sql("UPDATE coaching_invite_codes SET expires_at = now() WHERE athlete_id = :a")
        .param("a", id(athlete))
        .update();
    redeem(person("Tarde"), expired).andExpect(jsonPath("$.code").value("COACH_CODE_INVALID"));
  }

  @Test
  void aSecondCodeForTheSameCoachKeepsTheLink() throws Exception {
    String link = link(athlete, coach);
    redeem(coach, code(athlete))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.id").value(link))
        .andExpect(jsonPath("$.status").value("ACTIVE"));
  }

  @Test
  void theSixthAttemptInAnHourIsBlockedEvenWithAGoodCode() throws Exception {
    String good = code(athlete);
    // Lo mal escrito no es una adivinanza y no cuenta.
    redeem(coach, "123").andExpect(status().isNotFound());
    for (int i = 0; i < 5; i++) {
      redeem(coach, "0000000" + i).andExpect(status().isNotFound());
    }
    redeem(coach, good)
        .andExpect(status().isTooManyRequests())
        .andExpect(jsonPath("$.code").value("TEMPORARILY_BLOCKED"));
    redeem(person("Nuevo"), good).andExpect(status().isCreated());

    jdbc.sql("UPDATE coaching_failed_redeems SET failed_at = now() - interval '61 minutes'")
        .update();
    redeem(coach, code(athlete)).andExpect(status().isCreated());
  }

  @Test
  void manyToManyAndEachLinkEndsOnItsOwn() throws Exception {
    String second = person("Sara");
    String other = person("Beto");
    String link = link(athlete, coach);
    link(athlete, second);
    link(other, coach);

    // Un entrenador ve sus dos entrenados, nunca a la otra entrenadora.
    mvc.perform(get("/v1/coaching/links").with(user(coach)))
        .andExpect(jsonPath("$.links.length()").value(2))
        .andExpect(jsonPath("$.links[*].personName").value(not(hasItem("Sara"))));

    end(person("Nadie"), link).andExpect(status().isNotFound());
    end(coach, link).andExpect(status().isNoContent());
    end(athlete, link).andExpect(status().isNoContent());
    pull(coach, athlete)
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("COACH_LINK_NOT_ACTIVE"));
    edit(coach, athlete, op("routine", UUID.randomUUID(), "UPSERT", PRIVATE_ROUTINE.formatted("X")))
        .andExpect(status().isNotFound());
    accept(athlete, link).andExpect(status().isNotFound());
    pull(second, athlete).andExpect(status().isOk());
    pull(coach, other).andExpect(status().isOk());
    // El vínculo va en un solo sentido.
    pull(athlete, second).andExpect(status().isNotFound());
  }

  @Test
  void aCoachReadsTrainingAndBodyWeightButNotPausesNorProfileSettings() throws Exception {
    link(athlete, coach);
    own(
        athlete,
        op(
            "bodyWeightEntry",
            UUID.randomUUID(),
            "UPSERT",
            "{\"localDate\":\"2026-12-01\",\"weightKg\":71}"),
        op(
            "pausePeriod",
            UUID.randomUUID(),
            "UPSERT",
            "{\"startsOn\":\"2026-12-01\",\"endsOn\":\"2026-12-05\",\"reason\":\"ILLNESS\"}"),
        op(
            "profileSettings",
            id(athlete),
            "UPSERT",
            "{\"sex\":\"FEMALE\",\"warmups\":\"ALWAYS\"}"));
    String body = "";
    String cursor = null;
    boolean more = true;
    while (more) {
      var request = get("/v1/coaching/athletes/{id}/sync/pull", id(athlete)).with(user(coach));
      ResultActions page = mvc.perform(cursor == null ? request : request.param("cursor", cursor));
      body += page.andReturn().getResponse().getContentAsString();
      cursor = read(page, "$.nextCursor");
      more = Boolean.parseBoolean(read(page, "$.hasMore"));
    }
    assertThat(body)
        .contains("bodyWeightEntry")
        .doesNotContain("pausePeriod", "ILLNESS", "profileSettings", "FEMALE");
  }

  @Test
  void aCoachEditsOnlyTheRoutineAndTheAthleteSeesWhoChangedWhat() throws Exception {
    String second = person("Sara");
    link(athlete, coach);
    link(athlete, second);
    UUID routine = UUID.randomUUID();
    own(athlete, op("routine", routine, "UPSERT", PRIVATE_ROUTINE.formatted("Mía")));

    edit(coach, athlete, op("routine", routine, "UPSERT", PRIVATE_ROUTINE.formatted("De Leo")))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    // Repetir lo mismo no ensucia la lista.
    edit(coach, athlete, op("routine", routine, "UPSERT", PRIVATE_ROUTINE.formatted("De Leo")));
    UUID day = UUID.randomUUID();
    edit(
            second,
            athlete,
            op(
                "routineDay",
                day,
                "UPSERT",
                "{\"routineId\":\"%s\",\"dayOfWeek\":1,\"kind\":\"WORKOUT\",\"title\":\"Empuje\"}"
                    .formatted(routine)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    edit(second, athlete, op("routineDay", day, "DELETE", "null"))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));

    changes(athlete)
        .andExpect(jsonPath("$.items.length()").value(3))
        .andExpect(jsonPath("$.items[0].coachName").value("Sara"))
        .andExpect(jsonPath("$.items[0].before.title").value("Empuje"))
        .andExpect(jsonPath("$.items[0].after").isEmpty())
        .andExpect(jsonPath("$.items[1].before").isEmpty())
        .andExpect(jsonPath("$.items[2].coachName").value("Leo"))
        .andExpect(jsonPath("$.items[2].before.name").value("Mía"))
        .andExpect(jsonPath("$.items[2].after.name").value("De Leo"))
        .andExpect(jsonPath("$.nextCursor").isEmpty());
    changes(coach).andExpect(jsonPath("$.items.length()").value(0));

    // Registrar por el entrenado está fuera del contrato del entrenador.
    edit(
            coach,
            athlete,
            op(
                "bodyWeightEntry",
                UUID.randomUUID(),
                "UPSERT",
                "{\"localDate\":\"2026-12-01\",\"weightKg\":71}"))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void aCoachCannotPublishARoutine() throws Exception {
    link(athlete, coach);
    UUID mine = UUID.randomUUID();
    UUID created = UUID.randomUUID();
    own(athlete, op("routine", mine, "UPSERT", PRIVATE_ROUTINE.formatted("Mía")));
    edit(
            coach,
            athlete,
            op("routine", mine, "UPSERT", PUBLIC_ROUTINE.formatted("Editada")),
            op("routine", created, "UPSERT", PUBLIC_ROUTINE.formatted("Nueva")))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT visibility FROM routines WHERE owner_id = :o")
                .param("o", id(athlete))
                .query(String.class)
                .list())
        .containsExactly("PRIVATE", "PRIVATE");
  }

  @Test
  void aBrokenOperationIsRejectedAndLeavesNoTrace() throws Exception {
    link(athlete, coach);
    UUID good = UUID.randomUUID();
    edit(
            coach,
            athlete,
            op("routine", UUID.randomUUID(), "UPSERT", PRIVATE_ROUTINE.formatted("")),
            op("routine", good, "UPSERT", PRIVATE_ROUTINE.formatted("Buena")))
        .andExpect(jsonPath("$.results[0].status").value("REJECTED"))
        .andExpect(jsonPath("$.results[1].status").value("APPLIED"));
    changes(athlete)
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].entityId").value(good.toString()));
  }

  @Test
  void changesArePaged() throws Exception {
    link(athlete, coach);
    for (int batch = 0; batch < 2; batch++) {
      String[] ops = new String[30];
      for (int i = 0; i < ops.length; i++) {
        ops[i] = op("routine", UUID.randomUUID(), "UPSERT", PRIVATE_ROUTINE.formatted("R" + i));
      }
      edit(coach, athlete, ops).andExpect(status().isOk());
    }
    ResultActions first = changes(athlete).andExpect(jsonPath("$.items.length()").value(50));
    mvc.perform(
            get("/v1/coaching/changes")
                .param("cursor", read(first, "$.nextCursor"))
                .with(user(athlete)))
        .andExpect(jsonPath("$.items.length()").value(10))
        .andExpect(jsonPath("$.nextCursor").isEmpty());
  }

  @Test
  void exportAndDeletionCoverTheLinks() throws Exception {
    link(athlete, coach);
    edit(
        coach, athlete, op("routine", UUID.randomUUID(), "UPSERT", PRIVATE_ROUTINE.formatted("X")));
    mvc.perform(get("/v1/me/export").with(user(athlete)))
        .andExpect(jsonPath("$.entities[*].entity").value(hasItem("coachingLink")))
        .andExpect(jsonPath("$.entities[*].entity").value(hasItem("coachChange")));
    // El entrenador exporta su vínculo, no lo que hizo en la rutina de otra persona.
    mvc.perform(get("/v1/me/export").with(user(coach)))
        .andExpect(jsonPath("$.entities.length()").value(1));

    mvc.perform(delete("/v1/me").with(user(coach))).andExpect(status().isNoContent());
    mvc.perform(get("/v1/coaching/links").with(user(athlete)))
        .andExpect(jsonPath("$.links.length()").value(0));
    changes(athlete)
        .andExpect(jsonPath("$.items.length()").value(1))
        .andExpect(jsonPath("$.items[0].coachName").isEmpty());

    UUID athleteId = id(athlete);
    mvc.perform(delete("/v1/me").with(user(athlete))).andExpect(status().isNoContent());
    assertThat(
            jdbc.sql("SELECT count(*) FROM coaching_routine_changes WHERE athlete_id = :a")
                .param("a", athleteId)
                .query(Long.class)
                .single())
        .isZero();
  }

  @Test
  void theDailyCleanupRemovesExpiredCodesAndOldFailures() throws Exception {
    code(athlete);
    redeem(coach, "00000000");
    jdbc.sql("UPDATE coaching_invite_codes SET expires_at = now() - interval '1 minute'").update();
    jdbc.sql("UPDATE coaching_failed_redeems SET failed_at = now() - interval '2 hours'").update();
    jobs.stream().filter(j -> j.name().equals("cleanup")).forEach(ScheduledJob::run);
    assertThat(
            jdbc.sql(
                    "SELECT (SELECT count(*) FROM coaching_invite_codes) + (SELECT count(*) FROM coaching_failed_redeems)")
                .query(Long.class)
                .single())
        .isZero();
  }
}
