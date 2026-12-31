// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.matias.TestcontainersConfiguration;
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

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class CatalogAdminApiTest {

  private static final String BODY =
      """
      {"name":"%s","equipmentType":"BARBELL","measure":"REPS","loadDirection":"ADDED","laterality":"BILATERAL",
       "muscles":[{"muscle":"CHEST","role":"PRIMARY"},{"muscle":"TRICEPS","role":"SECONDARY"}]}
      """;

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor admin() {
    return jwt()
        .jwt(j -> j.subject("admin-" + UUID.randomUUID()))
        .authorities(
            new SimpleGrantedAuthority("ROLE_USER"), new SimpleGrantedAuthority("ROLE_ADMIN"));
  }

  private static RequestPostProcessor user() {
    return jwt()
        .jwt(j -> j.subject("user-" + UUID.randomUUID()))
        .authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private String create(RequestPostProcessor who, String key, String name) throws Exception {
    return mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(who)
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted(name)))
        .andExpect(status().isCreated())
        .andReturn()
        .getResponse()
        .getContentAsString();
  }

  @Test
  void seedHasBasicGlobalExercisesAllWithAPrimaryMuscle() {
    Integer global =
        jdbc.sql("SELECT count(*) FROM catalog_exercises WHERE scope = 'GLOBAL'")
            .query(Integer.class)
            .single();
    Integer withoutPrimary =
        jdbc.sql(
                """
                SELECT count(*) FROM catalog_exercises e WHERE NOT EXISTS
                (SELECT 1 FROM catalog_exercise_muscles m WHERE m.exercise_id = e.id AND m.role = 'PRIMARY')
                """)
            .query(Integer.class)
            .single();
    assertThat(global).isGreaterThanOrEqualTo(40);
    assertThat(withoutPrimary).isZero();
  }

  @Test
  void userCannotCreateGlobalExercises() throws Exception {
    mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(user())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted("Intruso")))
        .andExpect(status().isForbidden());
  }

  @Test
  void missingOrInvalidIdempotencyKeyIsAValidationFailure() throws Exception {
    mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted("Sin llave")))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(admin())
                .header("Idempotency-Key", "not-a-uuid")
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted("Llave mala")))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void aNumberOrANullCharacterIsNotAName() throws Exception {
    for (String name : List.of("0", "\"a\\u0000b\"")) {
      mvc.perform(
              post("/v1/admin/catalog/exercises")
                  .with(admin())
                  .header("Idempotency-Key", UUID.randomUUID().toString())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(BODY.replace("\"%s\"", name)))
          .andExpect(status().isUnprocessableContent());
    }
  }

  @Test
  void sameKeyAndBodyReplaysTheSameResponseWithoutDuplicating() throws Exception {
    RequestPostProcessor who = admin();
    String key = UUID.randomUUID().toString();
    String name = "Press idempotente " + key;
    String first = create(who, key, name);
    String second = create(who, key, name);
    assertThat(JsonPath.<String>read(second, "$.id"))
        .isEqualTo(JsonPath.<String>read(first, "$.id"));
    Integer rows =
        jdbc.sql("SELECT count(*) FROM catalog_exercises WHERE name = :n")
            .param("n", name)
            .query(Integer.class)
            .single();
    assertThat(rows).isEqualTo(1);
  }

  @Test
  void sameKeyWithAnotherBodyIsRejected() throws Exception {
    RequestPostProcessor who = admin();
    String key = UUID.randomUUID().toString();
    create(who, key, "Original " + key);
    mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(who)
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(BODY.formatted("Distinto " + key)))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("IDEMPOTENCY_KEY_REUSED"));
  }

  @Test
  void exerciseWithoutPrimaryMuscleIsRejected() throws Exception {
    mvc.perform(
            post("/v1/admin/catalog/exercises")
                .with(admin())
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"name":"Sin primario","equipmentType":"BARBELL","measure":"REPS","loadDirection":"ADDED",
                     "laterality":"BILATERAL","muscles":[{"muscle":"TRICEPS","role":"SECONDARY"}]}
                    """))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void adminCanRenameAnExercise() throws Exception {
    RequestPostProcessor who = admin();
    String id =
        JsonPath.read(
            create(who, UUID.randomUUID().toString(), "Viejo " + UUID.randomUUID()), "$.id");
    mvc.perform(
            patch("/v1/admin/catalog/exercises/" + id)
                .with(who)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Nuevo nombre\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("Nuevo nombre"));
  }

  @Test
  void patchOfUnknownExerciseIsNotFound() throws Exception {
    mvc.perform(
            patch("/v1/admin/catalog/exercises/" + UUID.randomUUID())
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"x\"}"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  @Test
  void archiveIsIdempotent() throws Exception {
    RequestPostProcessor who = admin();
    String id =
        JsonPath.read(
            create(who, UUID.randomUUID().toString(), "Archivable " + UUID.randomUUID()), "$.id");
    mvc.perform(post("/v1/admin/catalog/exercises/" + id + "/archive").with(who))
        .andExpect(status().isNoContent());
    mvc.perform(post("/v1/admin/catalog/exercises/" + id + "/archive").with(who))
        .andExpect(status().isNoContent());
    Integer archived =
        jdbc.sql(
                "SELECT count(*) FROM catalog_exercises WHERE id = :id AND archived_at IS NOT NULL")
            .param("id", UUID.fromString(id))
            .query(Integer.class)
            .single();
    assertThat(archived).isEqualTo(1);
    mvc.perform(post("/v1/admin/catalog/exercises/" + UUID.randomUUID() + "/archive").with(who))
        .andExpect(status().isNotFound());
  }

  @Test
  void nullMuscleEntryIsAValidationErrorNotAServerError() throws Exception {
    mvc.perform(
            patch("/v1/admin/catalog/exercises/" + UUID.randomUUID())
                .with(admin())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"muscles\":[null]}"))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }
}
