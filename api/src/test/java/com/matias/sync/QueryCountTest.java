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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import net.ttddyy.dsproxy.QueryCount;
import net.ttddyy.dsproxy.QueryCountHolder;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * AGENTS.md §10.8: sin N+1. Cuenta las consultas por endpoint con datos de sobra y falla si el
 * número depende de cuántas filas haya.
 */
@Import({TestcontainersConfiguration.class, QueryCountTest.Counting.class})
@SpringBootTest
@AutoConfigureMockMvc
class QueryCountTest {

  @TestConfiguration(proxyBeanMethods = false)
  static class Counting {
    @Bean
    static BeanPostProcessor countingDataSource() {
      return new BeanPostProcessor() {
        @Override
        public Object postProcessAfterInitialization(Object bean, String name)
            throws BeansException {
          return bean instanceof DataSource ds
              ? ProxyDataSourceBuilder.create(ds).countQuery().build()
              : bean;
        }
      };
    }
  }

  @Autowired MockMvc mvc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private void pushSets(String sub, int sessions, int setsPerSession) throws Exception {
    List<String> ops = new ArrayList<>();
    Instant at = Instant.now().minusSeconds(120);
    for (int s = 0; s < sessions; s++) {
      UUID session = UUID.randomUUID();
      ops.add(
          "{\"opId\":\"%s\",\"entity\":\"workoutSession\",\"action\":\"UPSERT\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"%s\",\"payload\":{\"localDate\":\"2026-12-1%d\",\"startedAt\":\"%s\"}}"
              .formatted(UUID.randomUUID(), session, at, s + 1, at));
      for (int n = 1; n <= setsPerSession; n++) {
        ops.add(
            "{\"opId\":\"%s\",\"entity\":\"bodyWeightEntry\",\"action\":\"UPSERT\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"%s\",\"payload\":{\"localDate\":\"2026-11-%02d\",\"weightKg\":80}}"
                .formatted(UUID.randomUUID(), UUID.randomUUID(), at, n));
      }
    }
    mvc.perform(
            post("/v1/sync/push")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"operations\":[" + String.join(",", ops) + "]}"))
        .andExpect(status().isOk());
  }

  private long queriesFor(String sub, String path) throws Exception {
    // Primera llamada: abre la cuenta y llena la caché del id de usuario.
    mvc.perform(get("/v1/me").with(user(sub))).andExpect(status().isOk());
    QueryCountHolder.clear();
    mvc.perform(get(path).with(user(sub))).andExpect(status().isOk());
    QueryCount count = QueryCountHolder.getGrandTotal();
    return count.getSelect() + count.getInsert() + count.getUpdate() + count.getDelete();
  }

  @Test
  void pullQueryCountDoesNotGrowWithTheNumberOfRows() throws Exception {
    String few = "qc-few-" + UUID.randomUUID();
    String many = "qc-many-" + UUID.randomUUID();
    mvc.perform(get("/v1/me").with(user(few)));
    mvc.perform(get("/v1/me").with(user(many)));
    pushSets(few, 1, 2);
    pushSets(many, 3, 30);

    long small = queriesFor(few, "/v1/sync/pull");
    long large = queriesFor(many, "/v1/sync/pull");

    assertThat(large).as("pull con más filas").isEqualTo(small);
    // Una consulta por módulo (rutinas, entrenamiento, cuerpo y catálogo), nunca por fila.
    assertThat(small).isLessThanOrEqualTo(4);
  }

  @Test
  void statsAndPublicListUseAFixedNumberOfQueries() throws Exception {
    String sub = "qc-stats-" + UUID.randomUUID();
    pushSets(sub, 2, 10);
    assertThat(queriesFor(sub, "/v1/sync/stats")).isLessThanOrEqualTo(4);
    // La página, sus ejercicios, sus músculos y sus autores: nunca una por rutina.
    assertThat(queriesFor(sub, "/v1/routines/public")).isLessThanOrEqualTo(4);
  }

  @Test
  void eachNewSetCostsTwoQueriesHoweverManyArriveTogether() throws Exception {
    String sub = "qc-push-" + UUID.randomUUID();
    mvc.perform(get("/v1/me").with(user(sub))).andExpect(status().isOk());
    // El primer envío llena las cachés de la cuenta.
    pushWorkout(sub, 1);
    long few = pushWorkout(sub, 5);
    long many = pushWorkout(sub, 45);
    assertThat(many - few).as("40 series más").isLessThanOrEqualTo(2 * 40);
  }

  /** Un entreno sin señal que llega de una vez: su ejercicio, la sesión y sus series. */
  private long pushWorkout(String sub, int sets) throws Exception {
    UUID session = UUID.randomUUID();
    UUID exercise = UUID.randomUUID();
    Instant at = Instant.now().minusSeconds(120);
    String op =
        "{\"opId\":\"%s\",\"entity\":\"%s\",\"action\":\"UPSERT\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"%s\",\"payload\":%s}";
    List<String> ops = new ArrayList<>();
    ops.add(
        op.formatted(
            UUID.randomUUID(),
            "personalExercise",
            exercise,
            at,
            "{\"name\":\"Press\",\"equipmentType\":\"BARBELL\",\"measure\":\"REPS\",\"loadDirection\":\"ADDED\",\"laterality\":\"BILATERAL\",\"muscles\":[{\"muscle\":\"CHEST\",\"role\":\"PRIMARY\"}]}"));
    ops.add(
        op.formatted(
            UUID.randomUUID(),
            "workoutSession",
            session,
            at,
            "{\"localDate\":\"2026-12-01\",\"startedAt\":\"%s\",\"finishedAt\":\"%s\"}"
                .formatted(at, at)));
    for (int n = 1; n <= sets; n++) {
      ops.add(
          op.formatted(
              UUID.randomUUID(),
              "setEntry",
              UUID.randomUUID(),
              at,
              "{\"sessionId\":\"%s\",\"exerciseId\":\"%s\",\"setNumber\":%d,\"weight\":60,\"reps\":10,\"performedAt\":\"%s\"}"
                  .formatted(session, exercise, n, at)));
    }
    QueryCountHolder.clear();
    mvc.perform(
            post("/v1/sync/push")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"operations\":[" + String.join(",", ops) + "]}"))
        .andExpect(status().isOk())
        .andExpect(
            org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath(
                    "$.results[?(@.status == 'APPLIED')]")
                .value(org.hamcrest.Matchers.hasSize(sets + 2)));
    QueryCount count = QueryCountHolder.getGrandTotal();
    return count.getSelect() + count.getInsert() + count.getUpdate() + count.getDelete();
  }
}
