// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.json.JsonMapper;

/**
 * AGENTS.md §10.6, regla 8: las entradas maliciosas se guardan como texto literal y no cambian el
 * resultado de ninguna consulta. Cubre cada punto donde el texto del usuario llega a la base.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class SqlInjectionTest {

  private static final List<String> PAYLOADS =
      List.of(
          "' OR 1=1 --",
          "'; DROP TABLE routines; --",
          "\" OR \"\"=\"",
          "Robert'); DROP TABLE catalog_exercises;--",
          "‘ OR ’1’=’1",
          "%' OR '%'='",
          "\\'; SELECT pg_sleep(5); --");

  private static final JsonMapper JSON = JsonMapper.builder().build();

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private long count(String table) {
    return jdbc.sql("SELECT count(*) FROM " + table).query(Long.class).single();
  }

  @Test
  void maliciousTextIsStoredAndReturnedLiterally() throws Exception {
    String sub = "inj-" + UUID.randomUUID();
    long exercisesBefore = count("catalog_exercises");
    for (String evil : PAYLOADS) {
      String name = JSON.writeValueAsString(evil);
      UUID routine = UUID.randomUUID();
      UUID exercise = UUID.randomUUID();
      Instant at = Instant.now().minusSeconds(30);
      String body =
          """
          {"operations":[
          {"opId":"%s","entity":"routine","action":"UPSERT","entityId":"%s","clientUpdatedAt":"%s",
           "payload":{"name":%s,"visibility":"PUBLIC","isActive":false}},
          {"opId":"%s","entity":"personalExercise","action":"UPSERT","entityId":"%s","clientUpdatedAt":"%s",
           "payload":{"name":%s,"equipmentType":"CABLE","measure":"REPS","loadDirection":"ADDED","laterality":"BILATERAL","muscles":[{"muscle":"BACK","role":"PRIMARY"}]}}
          ]}
          """
              .formatted(
                  UUID.randomUUID(), routine, at, name, UUID.randomUUID(), exercise, at, name);
      mvc.perform(
              post("/v1/sync/push")
                  .with(user(sub))
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(body))
          .andExpect(status().isOk())
          .andExpect(jsonPath("$.results[0].status").value("APPLIED"))
          .andExpect(jsonPath("$.results[1].status").value("APPLIED"));

      // Las filas se guardaron con el texto tal cual y las tablas siguen ahí.
      assertThat(
              jdbc.sql("SELECT name FROM routines WHERE id = :id")
                  .param("id", routine)
                  .query(String.class)
                  .single())
          .isEqualTo(evil);
      assertThat(
              jdbc.sql("SELECT name FROM catalog_exercises WHERE id = :id")
                  .param("id", exercise)
                  .query(String.class)
                  .single())
          .isEqualTo(evil);
    }
    // Solo se agregaron los ejercicios propios: nada se borró ni se multiplicó.
    assertThat(count("catalog_exercises")).isEqualTo(exercisesBefore + PAYLOADS.size());

    // Ninguna consulta de lectura cambia de resultado por el texto guardado.
    mvc.perform(get("/v1/sync/pull").with(user(sub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.changes.length()").value(org.hamcrest.Matchers.greaterThan(0)));
    mvc.perform(get("/v1/routines/public").with(user("reader-" + UUID.randomUUID())))
        .andExpect(status().isOk());
  }

  @Test
  void maliciousParametersAreRejectedBeforeTheDatabase() throws Exception {
    RequestPostProcessor me = user("inj-param-" + UUID.randomUUID());
    for (String evil : PAYLOADS) {
      mvc.perform(get("/v1/sync/pull").param("cursor", evil).with(me))
          .andExpect(status().isUnprocessableContent());
      mvc.perform(get("/v1/routines/public").param("cursor", evil).with(me))
          .andExpect(status().is4xxClientError());
      mvc.perform(get("/v1/routines/public/{id}", evil).with(me))
          .andExpect(status().is4xxClientError());
    }
  }
}
