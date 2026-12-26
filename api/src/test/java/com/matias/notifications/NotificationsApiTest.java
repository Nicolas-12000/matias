// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.matias.TestcontainersConfiguration;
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

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class NotificationsApiTest {

  @Autowired MockMvc mvc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static final String FCM = "https://fcm.googleapis.com/fcm/send/abc";

  private static String subscription(String endpoint) {
    return "{\"endpoint\":\"%s\",\"p256dh\":\"BKey\",\"auth\":\"secret\"}".formatted(endpoint);
  }

  @Test
  void preferencesAreSavedAndValidated() throws Exception {
    String sub = "n-" + UUID.randomUUID();
    mvc.perform(
            put("/v1/notifications/preferences")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"localTime\":\"06:30\",\"timeZone\":\"America/Bogota\",\"enabled\":true}"))
        .andExpect(status().isNoContent());
    mvc.perform(
            put("/v1/notifications/preferences")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"localTime\":\"25:99\",\"timeZone\":\"Mars/Base\",\"enabled\":true}"))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void subscriptionNeedsAKeyIsIdempotentAndOnlyAcceptsKnownPushServices() throws Exception {
    String sub = "n-" + UUID.randomUUID();
    String key = UUID.randomUUID().toString();
    mvc.perform(
            post("/v1/notifications/subscriptions")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content(subscription(FCM)))
        .andExpect(status().isUnprocessableContent());
    String first =
        mvc.perform(
                post("/v1/notifications/subscriptions")
                    .with(user(sub))
                    .header("Idempotency-Key", key)
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(subscription(FCM)))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    mvc.perform(
            post("/v1/notifications/subscriptions")
                .with(user(sub))
                .header("Idempotency-Key", key)
                .contentType(MediaType.APPLICATION_JSON)
                .content(subscription(FCM)))
        .andExpect(status().isCreated())
        .andExpect(
            org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                .json(first));
    // SSRF: ni direcciones internas ni http plano ni hosts que solo terminan parecido.
    for (String bad :
        new String[] {
          "http://fcm.googleapis.com/x",
          "https://169.254.169.254/latest",
          "https://evilfcm.googleapis.com.attacker.io/x",
          "https://localhost/x"
        }) {
      mvc.perform(
              post("/v1/notifications/subscriptions")
                  .with(user(sub))
                  .header("Idempotency-Key", UUID.randomUUID().toString())
                  .contentType(MediaType.APPLICATION_JSON)
                  .content(subscription(bad)))
          .andExpect(status().isUnprocessableContent());
    }
  }

  @Test
  void theAccountExportCarriesTheReminderButNotTheKeysOfTheBrowser() throws Exception {
    String sub = "n-" + UUID.randomUUID();
    mvc.perform(
            put("/v1/notifications/preferences")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    "{\"localTime\":\"06:30\",\"timeZone\":\"America/Bogota\",\"enabled\":true}"))
        .andExpect(status().isNoContent());
    mvc.perform(
            post("/v1/notifications/subscriptions")
                .with(user(sub))
                .header("Idempotency-Key", UUID.randomUUID().toString())
                .contentType(MediaType.APPLICATION_JSON)
                .content(subscription(FCM + "3")))
        .andExpect(status().isCreated());
    String body =
        mvc.perform(get("/v1/me/export").with(user(sub)))
            .andExpect(jsonPath("$.entities.length()").value(2))
            .andExpect(jsonPath("$.entities[0].entity").value("notificationPreferences"))
            .andExpect(jsonPath("$.entities[0].data.localTime").value("06:30"))
            .andReturn()
            .getResponse()
            .getContentAsString();
    assertThat(body).contains("notificationSubscription").doesNotContain(FCM, "p256dh");
  }

  @Test
  void anotherUserCannotDeleteMySubscription() throws Exception {
    String owner = "n-" + UUID.randomUUID();
    String body =
        mvc.perform(
                post("/v1/notifications/subscriptions")
                    .with(user(owner))
                    .header("Idempotency-Key", UUID.randomUUID().toString())
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(subscription(FCM + "2")))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.id").exists())
            .andReturn()
            .getResponse()
            .getContentAsString();
    String id = JsonPath.read(body, "$.id");
    mvc.perform(
            delete("/v1/notifications/subscriptions/{id}", id)
                .with(user("thief-" + UUID.randomUUID())))
        .andExpect(status().isNotFound());
    mvc.perform(delete("/v1/notifications/subscriptions/{id}", id).with(user(owner)))
        .andExpect(status().isNoContent());
  }

  @Test
  void internalJobsNeedTheSharedSecret() throws Exception {
    mvc.perform(post("/internal/jobs/cleanup").with(user("x"))).andExpect(status().isForbidden());
    mvc.perform(post("/internal/jobs/cleanup").with(user("x")).header("X-Jobs-Secret", "wrong"))
        .andExpect(status().isForbidden());
    mvc.perform(
            post("/internal/jobs/cleanup").with(user("x")).header("X-Jobs-Secret", "test-secret"))
        .andExpect(status().isNoContent());
    mvc.perform(post("/internal/jobs/nope").with(user("x")).header("X-Jobs-Secret", "test-secret"))
        .andExpect(status().isNotFound());
  }
}
