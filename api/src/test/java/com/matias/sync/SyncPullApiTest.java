// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.matias.TestcontainersConfiguration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class SyncPullApiTest {

  @Autowired MockMvc mvc;

  private static final JsonMapper JSON = JsonMapper.builder().build();

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private void push(String sub, String... ops) throws Exception {
    mvc.perform(
            post("/v1/sync/push")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"operations\":[" + String.join(",", ops) + "]}"))
        .andExpect(status().isOk());
  }

  private static String op(String entity, String action, UUID id, Instant at, String payload) {
    return "{\"opId\":\"%s\",\"entity\":\"%s\",\"action\":\"%s\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"%s\",\"payload\":%s}"
        .formatted(UUID.randomUUID(), entity, action, id, at, payload);
  }

  private JsonNode pull(String sub, String cursor) throws Exception {
    var request = get("/v1/sync/pull").with(user(sub));
    if (cursor != null) {
      request.param("cursor", cursor);
    }
    return JSON.readTree(
        mvc.perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  private static List<JsonNode> of(JsonNode page, String entity) {
    return page.get("changes")
        .valueStream()
        .filter(c -> entity.equals(c.get("entity").asString()))
        .toList();
  }

  @Test
  void returnsOwnChangesAndGlobalCatalogOnlyWithCamelCaseData() throws Exception {
    String sub = "puller-" + UUID.randomUUID();
    UUID routine = UUID.randomUUID();
    Instant t = Instant.now().minusSeconds(60);
    push(
        sub,
        op(
            "routine",
            "UPSERT",
            routine,
            t,
            "{\"name\":\"Lower B\",\"visibility\":\"PRIVATE\",\"isActive\":false}"));
    push(
        "other-" + UUID.randomUUID(),
        op(
            "routine",
            "UPSERT",
            UUID.randomUUID(),
            t,
            "{\"name\":\"Ajena\",\"visibility\":\"PRIVATE\",\"isActive\":false}"));

    JsonNode page = pull(sub, null);

    assertThat(of(page, "routine")).hasSize(1);
    JsonNode data = of(page, "routine").getFirst().get("data");
    assertThat(data.get("name").asString()).isEqualTo("Lower B");
    assertThat(data.has("isActive")).isTrue();
    assertThat(data.has("owner_id") || data.has("ownerId") || data.has("updatedAt")).isFalse();
    List<JsonNode> global = of(page, "globalExercise");
    assertThat(global).isNotEmpty();
    assertThat(global.getFirst().get("data").get("muscles")).isNotEmpty();
    assertThat(page.get("changes").valueStream().map(c -> c.get("data").toString()).toList())
        .noneMatch(s -> s.contains("Ajena"));
  }

  @Test
  void aRoutineKeepsTheMonthItWasStartedAndRejectsOneThatIsNotAPastMonth() throws Exception {
    String sub = "since-" + UUID.randomUUID();
    Instant t = Instant.now().minusSeconds(60);
    String data = "{\"name\":\"R\",\"visibility\":\"PRIVATE\",\"isActive\":false,\"startedOn\":%s}";
    UUID routine = UUID.randomUUID();
    push(sub, op("routine", "UPSERT", routine, t, data.formatted("\"2026-03\"")));
    assertThat(startedOn(sub).asString()).isEqualTo("2026-03");

    push(sub, op("routine", "UPSERT", routine, t.plusSeconds(1), data.formatted("null")));
    assertThat(startedOn(sub).isNull()).isTrue();

    for (String wrong : List.of("\"2999-01\"", "\"2026-13\"", "\"2026-03-04\"", "\"\"")) {
      push(sub, op("routine", "UPSERT", UUID.randomUUID(), t, data.formatted(wrong)));
    }
    assertThat(of(pull(sub, null), "routine")).hasSize(1);
  }

  private JsonNode startedOn(String sub) throws Exception {
    return of(pull(sub, null), "routine").getFirst().get("data").get("startedOn");
  }

  @Test
  void cursorSkipsWhatWasDeliveredAndTombstonesArrive() throws Exception {
    String sub = "tomb-" + UUID.randomUUID();
    UUID routine = UUID.randomUUID();
    Instant t = Instant.now().minusSeconds(60);
    push(
        sub,
        op(
            "routine",
            "UPSERT",
            routine,
            t,
            "{\"name\":\"X\",\"visibility\":\"PRIVATE\",\"isActive\":false}"));
    JsonNode first = pull(sub, null);
    String cursor = first.get("nextCursor").asString();

    JsonNode empty = pull(sub, cursor);
    assertThat(empty.get("changes").size()).isZero();
    assertThat(empty.get("nextCursor").asString()).isEqualTo(cursor);

    push(sub, op("routine", "DELETE", routine, t.plusSeconds(5), "null"));
    JsonNode after = pull(sub, cursor);
    assertThat(of(after, "routine")).hasSize(1);
    assertThat(of(after, "routine").getFirst().get("deleted").asBoolean()).isTrue();
    assertThat(after.get("hasMore").asBoolean()).isFalse();
  }

  @Test
  void emptyCursorIsValidationFailed() throws Exception {
    mvc.perform(get("/v1/sync/pull").param("cursor", "").with(user("c-" + UUID.randomUUID())))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void malformedCursorIsValidationFailed() throws Exception {
    mvc.perform(
            get("/v1/sync/pull")
                .param("cursor", "not-a-cursor")
                .with(user("c-" + UUID.randomUUID())))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void statsCountLiveRowsPerEntity() throws Exception {
    String sub = "stats-" + UUID.randomUUID();
    Instant t = Instant.now().minusSeconds(60);
    UUID gone = UUID.randomUUID();
    push(
        sub,
        op(
            "routine",
            "UPSERT",
            UUID.randomUUID(),
            t,
            "{\"name\":\"A\",\"visibility\":\"PRIVATE\",\"isActive\":false}"),
        op(
            "routine",
            "UPSERT",
            gone,
            t,
            "{\"name\":\"B\",\"visibility\":\"PRIVATE\",\"isActive\":false}"),
        op("routine", "DELETE", gone, t.plusSeconds(1), "null"));

    String body =
        mvc.perform(get("/v1/sync/stats").with(user(sub)))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    Map<String, Object> counts =
        JSON.readValue(body, JsonNode.class)
            .get("counts")
            .propertyStream()
            .collect(
                java.util.stream.Collectors.toMap(Map.Entry::getKey, e -> e.getValue().asLong()));
    assertThat(counts).containsEntry("routine", 1L).containsEntry("setEntry", 0L);
  }
}
