// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class AccountApiTest {

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static RequestPostProcessor admin() {
    return jwt()
        .jwt(j -> j.subject("admin-" + UUID.randomUUID()))
        .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
  }

  private void push(String sub, String entity, UUID id, String payload) throws Exception {
    mvc.perform(
            post("/v1/sync/push")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"operations\":[{\"opId\":\"%s\",\"entity\":\"%s\",\"action\":\"UPSERT\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"%s\",\"payload\":%s}]}"
                        .formatted(
                            UUID.randomUUID(),
                            entity,
                            id,
                            Instant.now().minusSeconds(30),
                            payload)))
        .andExpect(status().isOk());
  }

  private UUID owner(String sub) {
    return jdbc.sql("SELECT id FROM identity_users WHERE auth_subject = :s")
        .param("s", sub)
        .query(UUID.class)
        .single();
  }

  private long rows(String table, UUID owner) {
    return jdbc.sql("SELECT count(*) FROM " + table + " WHERE owner_id = :o")
        .param("o", owner)
        .query(Long.class)
        .single();
  }

  private void saveNotifications(UUID owner) {
    jdbc.sql("INSERT INTO notifications_preferences (owner_id) VALUES (:o)")
        .param("o", owner)
        .update();
    jdbc.sql(
            "INSERT INTO notifications_subscriptions (id, owner_id, endpoint, p256dh, auth)"
                + " VALUES (:id, :o, 'https://push.example/1', 'k', 'a')")
        .param("id", UUID.randomUUID())
        .param("o", owner)
        .update();
  }

  private void birthDate(String sub, String value, int expected) throws Exception {
    mvc.perform(
            put("/v1/me/birth-date")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"birthDate\":" + value + "}"))
        .andExpect(status().is(expected));
  }

  @Test
  void birthDateIsOptionalExportedAndRemovable() throws Exception {
    String sub = "born-" + UUID.randomUUID();
    birthDate(sub, "\"1990-03-14\"", 204);
    birthDate(sub, "\"1800-01-01\"", 422);
    birthDate(sub, "\"1990-02-31\"", 422);
    birthDate(sub, "\"9999-01-01\"", 422);
    // Un texto vacío no es null: antes borraba la fecha sin avisar.
    birthDate(sub, "\"\"", 422);
    birthDate(sub, "\" \"", 422);
    birthDate(sub, "0", 422);
    // Una lista vacía también la borraba; las otras dos formas no son una fecha del contrato.
    birthDate(sub, "[]", 422);
    birthDate(sub, "[1990,3,14]", 422);
    birthDate(sub, "\"1990-03-14T10:00:00Z\"", 422);
    mvc.perform(
            put("/v1/me/birth-date")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnprocessableContent());
    mvc.perform(get("/v1/me").with(user(sub)))
        .andExpect(jsonPath("$.birthDate").value("1990-03-14"));
    mvc.perform(get("/v1/me/export").with(user(sub)))
        .andExpect(jsonPath("$.profile.birthDate").value("1990-03-14"));
    birthDate(sub, "null", 204);
    mvc.perform(get("/v1/me").with(user(sub))).andExpect(jsonPath("$.birthDate").isEmpty());
  }

  @Test
  void exportHoldsOnlyTheCallersLiveData() throws Exception {
    String sub = "export-" + UUID.randomUUID();
    push(
        sub,
        "bodyWeightEntry",
        UUID.randomUUID(),
        "{\"localDate\":\"2026-12-01\",\"weightKg\":80}");
    push(
        "other-" + UUID.randomUUID(),
        "bodyWeightEntry",
        UUID.randomUUID(),
        "{\"localDate\":\"2026-12-01\",\"weightKg\":99}");

    mvc.perform(get("/v1/me/export").with(user(sub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.entities.length()").value(1))
        .andExpect(jsonPath("$.entities[0].entity").value("bodyWeightEntry"))
        .andExpect(jsonPath("$.entities[0].data.weightKg").value(80.0))
        .andExpect(jsonPath("$.profile.id").exists());
  }

  @Test
  void deletingTheAccountErasesItsDataAndLeavesOthersAlone() throws Exception {
    String sub = "bye-" + UUID.randomUUID();
    String other = "stay-" + UUID.randomUUID();
    push(
        sub,
        "bodyWeightEntry",
        UUID.randomUUID(),
        "{\"localDate\":\"2026-12-01\",\"weightKg\":80}");
    push(
        sub,
        "routine",
        UUID.randomUUID(),
        "{\"name\":\"Mia\",\"visibility\":\"PUBLIC\",\"isActive\":true}");
    push(
        other,
        "bodyWeightEntry",
        UUID.randomUUID(),
        "{\"localDate\":\"2026-12-01\",\"weightKg\":70}");
    UUID id = owner(sub);
    UUID otherId = owner(other);

    saveNotifications(id);
    saveNotifications(otherId);

    mvc.perform(delete("/v1/me").with(user(sub))).andExpect(status().isNoContent());

    assertThat(rows("notifications_preferences", id)).isZero();
    assertThat(rows("notifications_subscriptions", id)).isZero();
    assertThat(rows("notifications_preferences", otherId)).isEqualTo(1);
    assertThat(rows("notifications_subscriptions", otherId)).isEqualTo(1);
    assertThat(rows("body_entries", id)).isZero();
    assertThat(rows("routines", id)).isZero();
    assertThat(rows("sync_applied_operations", id)).isZero();
    assertThat(rows("body_entries", otherId)).isEqualTo(1);
    // Con el mismo token la cuenta no revive.
    mvc.perform(get("/v1/me").with(user(sub))).andExpect(status().isUnauthorized());
  }

  @Test
  void adminUnpublishesAndItIsIdempotent() throws Exception {
    String sub = "owner-" + UUID.randomUUID();
    UUID routine = UUID.randomUUID();
    push(
        sub,
        "routine",
        routine,
        "{\"name\":\"Publica\",\"visibility\":\"PUBLIC\",\"isActive\":false}");

    mvc.perform(post("/v1/admin/routines/{id}/unpublish", routine).with(user("plain-user")))
        .andExpect(status().isForbidden());
    mvc.perform(post("/v1/admin/routines/{id}/unpublish", routine).with(admin()))
        .andExpect(status().isNoContent());
    mvc.perform(post("/v1/admin/routines/{id}/unpublish", routine).with(admin()))
        .andExpect(status().isNoContent());
    mvc.perform(get("/v1/routines/public/{id}", routine).with(user("plain-user")))
        .andExpect(status().isNotFound());
    mvc.perform(post("/v1/admin/routines/{id}/unpublish", UUID.randomUUID()).with(admin()))
        .andExpect(status().isNotFound());
  }

  /** El tope de DSQL (3.000 filas por transacción), imitado con un disparador en Postgres. */
  private void limitRowsPerTransaction() {
    jdbc.sql(
            """
            CREATE OR REPLACE FUNCTION test_row_limit() RETURNS trigger LANGUAGE plpgsql AS $$
            DECLARE total int;
            BEGIN
              total := coalesce(nullif(current_setting('test.deleted', true), '')::int, 0)
                  + (SELECT count(*) FROM gone);
              PERFORM set_config('test.deleted', total::text, true);
              IF total > 3000 THEN RAISE EXCEPTION 'transaction row limit exceeded'; END IF;
              RETURN NULL;
            END $$
            """)
        .update();
    jdbc.sql(
            "CREATE OR REPLACE TRIGGER test_row_limit AFTER DELETE ON training_set_entries"
                + " REFERENCING OLD TABLE AS gone FOR EACH STATEMENT EXECUTE FUNCTION test_row_limit()")
        .update();
  }

  @Test
  void anAccountWithYearsOfSetsFitsTheDatabaseTransactionLimit() throws Exception {
    String sub = "veteran-" + UUID.randomUUID();
    mvc.perform(get("/v1/me").with(user(sub))).andExpect(status().isOk());
    UUID owner = owner(sub);
    UUID session = UUID.randomUUID();
    jdbc.sql(
            "INSERT INTO training_sessions (id, owner_id, local_date, started_at, finished_at, status,"
                + " client_updated_at) VALUES (:id, :o, current_date, now(), now(), 'COMPLETED', now())")
        .param("id", session)
        .param("o", owner)
        .update();
    jdbc.sql(
            """
            INSERT INTO training_set_entries (id, owner_id, session_id, exercise_id, set_number,
                weight, unit, weight_kg, reps, performed_at, client_updated_at)
            SELECT gen_random_uuid(), :o, :session, gen_random_uuid(), 1,
                60, 'KG', 60, 10, now(), now()
            FROM generate_series(1, 3500)
            """)
        .param("o", owner)
        .param("session", session)
        .update();
    limitRowsPerTransaction();
    try {
      mvc.perform(delete("/v1/me").with(user(sub))).andExpect(status().isNoContent());
      assertThat(rows("training_set_entries", owner)).isZero();
    } finally {
      jdbc.sql("DROP TRIGGER test_row_limit ON training_set_entries").update();
    }
  }
}
