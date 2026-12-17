// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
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
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class SyncPushApiTest {

  @Autowired MockMvc mvc;

  @Autowired JdbcClient jdbc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static String weightOp(UUID opId, UUID entityId, String day, String kg, Instant at) {
    return """
    {"opId":"%s","entity":"bodyWeightEntry","action":"UPSERT","entityId":"%s",
     "clientUpdatedAt":"%s","payload":{"localDate":"%s","weightKg":%s}}
    """
        .formatted(opId, entityId, at, day, kg);
  }

  private static String deleteOp(UUID opId, UUID entityId, Instant at) {
    return """
    {"opId":"%s","entity":"bodyWeightEntry","action":"DELETE","entityId":"%s","clientUpdatedAt":"%s"}
    """
        .formatted(opId, entityId, at);
  }

  private org.springframework.test.web.servlet.ResultActions push(String sub, String... ops)
      throws Exception {
    return mvc.perform(
        post("/v1/sync/push")
            .with(user(sub))
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"operations\":[" + String.join(",", ops) + "]}"));
  }

  private UUID ownerId(String sub) throws Exception {
    mvc.perform(
        org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/v1/me")
            .with(user(sub)));
    return jdbc.sql("SELECT id FROM identity_users WHERE auth_subject = :s")
        .param("s", sub)
        .query(UUID.class)
        .single();
  }

  private long entries(UUID owner) {
    return jdbc.sql("SELECT count(*) FROM body_entries WHERE owner_id = :o AND deleted_at IS NULL")
        .param("o", owner)
        .query(Long.class)
        .single();
  }

  @Test
  void appliesAndReplaysTheSameOperationOnce() throws Exception {
    String sub = "pusher-" + UUID.randomUUID();
    UUID op = UUID.randomUUID();
    String body = weightOp(op, UUID.randomUUID(), "2026-12-01", "75.5", Instant.now());
    push(sub, body)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    push(sub, body)
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    assertThat(entries(ownerId(sub))).isEqualTo(1);
  }

  @Test
  void secondDeviceSameDayUpdatesTheSameRowAndOlderWritesLose() throws Exception {
    String sub = "pusher-" + UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(sub, weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-02", "80", t0))
        .andExpect(status().isOk());
    push(
            sub,
            weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-02", "81", t0.plusSeconds(10)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    push(
            sub,
            weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-02", "70", t0.minusSeconds(30)))
        .andExpect(jsonPath("$.results[0].status").value("APPLIED"));
    UUID owner = ownerId(sub);
    assertThat(entries(owner)).isEqualTo(1);
    assertThat(
            jdbc.sql("SELECT weight_kg FROM body_entries WHERE owner_id = :o")
                .param("o", owner)
                .query(java.math.BigDecimal.class)
                .single()
                .intValue())
        .isEqualTo(81);
  }

  @Test
  void deleteLeavesATombstone() throws Exception {
    String sub = "pusher-" + UUID.randomUUID();
    UUID id = UUID.randomUUID();
    Instant t0 = Instant.now().minusSeconds(60);
    push(sub, weightOp(UUID.randomUUID(), id, "2026-12-03", "75", t0)).andExpect(status().isOk());
    push(sub, deleteOp(UUID.randomUUID(), id, t0.plusSeconds(5))).andExpect(status().isOk());
    UUID owner = ownerId(sub);
    assertThat(entries(owner)).isZero();
    assertThat(
            jdbc.sql("SELECT count(*) FROM body_entries WHERE id = :id AND deleted_at IS NOT NULL")
                .param("id", id)
                .query(Long.class)
                .single())
        .isEqualTo(1);
  }

  @Test
  void aRejectedOperationDoesNotStopTheRestAndCannotTouchAnotherUsersRow() throws Exception {
    String victim = "victim-" + UUID.randomUUID();
    UUID victimRow = UUID.randomUUID();
    push(
            victim,
            weightOp(
                UUID.randomUUID(), victimRow, "2026-12-04", "90", Instant.now().minusSeconds(60)))
        .andExpect(status().isOk());

    String attacker = "attacker-" + UUID.randomUUID();
    push(
            attacker,
            weightOp(UUID.randomUUID(), victimRow, "2026-12-04", "1", Instant.now()),
            weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-04", "-5", Instant.now()),
            weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-05", "70", Instant.now()))
        .andExpect(jsonPath("$.results[0].status").value("REJECTED"))
        .andExpect(jsonPath("$.results[0].code").value("RESOURCE_NOT_FOUND"))
        .andExpect(jsonPath("$.results[1].status").value("REJECTED"))
        .andExpect(jsonPath("$.results[1].code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.results[1].errorId").isNotEmpty())
        .andExpect(jsonPath("$.results[2].status").value("APPLIED"));
    assertThat(
            jdbc.sql("SELECT weight_kg FROM body_entries WHERE id = :id")
                .param("id", victimRow)
                .query(java.math.BigDecimal.class)
                .single()
                .intValue())
        .isEqualTo(90);
  }

  @Test
  void rejectsEmptyAndOversizedBatches() throws Exception {
    push("pusher-" + UUID.randomUUID()).andExpect(status().isUnprocessableContent());
    String op = weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-06", "75", Instant.now());
    String[] many = new String[101];
    java.util.Arrays.fill(many, op);
    push("pusher-" + UUID.randomUUID(), many).andExpect(status().isUnprocessableContent());
  }

  @Test
  void unknownFieldsAreRejected() throws Exception {
    mvc.perform(
            post("/v1/sync/push")
                .with(user("pusher-" + UUID.randomUUID()))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"operations\":[],\"surprise\":1}"))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void appliedResultsOmitCodeAndNonObjectPayloadsAreRejected() throws Exception {
    push(
            "pusher-" + UUID.randomUUID(),
            weightOp(UUID.randomUUID(), UUID.randomUUID(), "2026-12-07", "75", Instant.now()))
        .andExpect(jsonPath("$.results[0].code").doesNotExist());
    mvc.perform(
            post("/v1/sync/push")
                .with(user("pusher-" + UUID.randomUUID()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"operations\":[{\"opId\":\""
                        + UUID.randomUUID()
                        + "\",\"entity\":\"setEntry\",\"action\":\"UPSERT\",\"entityId\":\""
                        + UUID.randomUUID()
                        + "\",\"clientUpdatedAt\":\"2026-12-01T00:00:00Z\",\"payload\":[1]}]}"))
        .andExpect(status().isUnprocessableContent());
  }
}
