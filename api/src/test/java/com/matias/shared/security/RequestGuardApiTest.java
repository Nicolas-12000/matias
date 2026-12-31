// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.matias.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

/** Cadena de filtros de AGENTS.md §10.3: lo que se rechaza antes de tocar la base. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "matias.guard.min-client-version=2.0.0")
@AutoConfigureMockMvc
class RequestGuardApiTest {

  @Autowired MockMvc mvc;

  private static org.springframework.test.web.servlet.request.RequestPostProcessor user() {
    return jwt()
        .jwt(j -> j.subject("guard-user"))
        .authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  @Test
  void apiResponsesAreNeverCacheable() throws Exception {
    mvc.perform(get("/v1/health"))
        .andExpect(status().isOk())
        .andExpect(
            header().string("Cache-Control", org.hamcrest.Matchers.containsString("no-store")));
  }

  @Test
  void everyResponseCarriesServerTiming() throws Exception {
    mvc.perform(get("/v1/health"))
        .andExpect(
            header()
                .string(
                    "Server-Timing",
                    org.hamcrest.Matchers.matchesPattern("total;dur=\\d+(\\.\\d+)?")));
    // También las rechazadas por los filtros (sin token).
    mvc.perform(get("/v1/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(header().exists("Server-Timing"));
  }

  @Test
  void responsesCarryRestrictiveSecurityHeaders() throws Exception {
    // También en las rechazadas sin token: una API JSON no necesita cargar nada ni ser embebida.
    mvc.perform(get("/v1/me"))
        .andExpect(
            header()
                .string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"))
        .andExpect(header().exists("Permissions-Policy"));
  }

  @Test
  void bodyOverTheLimitIsRefusedWith413() throws Exception {
    mvc.perform(
            post("/v1/sync/push")
                .with(user())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"pad\":\"" + "a".repeat(300_000) + "\"}"))
        .andExpect(status().is(413))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void bodyThatHidesItsSizeIsRefusedWith411() throws Exception {
    mvc.perform(
            post("/v1/sync/push")
                .with(user())
                .header("Transfer-Encoding", "chunked")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"operations\":[]}"))
        .andExpect(status().is(411))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void bodyThatIsNotJsonIsRefusedWith415() throws Exception {
    mvc.perform(post("/v1/sync/push").with(user()).contentType(MediaType.TEXT_PLAIN).content("x"))
        .andExpect(status().is(415));
  }

  @Test
  void oldClientGets426AndUpToDateClientPasses() throws Exception {
    mvc.perform(get("/v1/me").with(user()).header("X-Client-Version", "1.9.9"))
        .andExpect(status().is(426))
        .andExpect(jsonPath("$.code").value("CLIENT_UPDATE_REQUIRED"));
    mvc.perform(get("/v1/me").with(user()).header("X-Client-Version", "2.0.0"))
        .andExpect(status().isOk());
  }
}
