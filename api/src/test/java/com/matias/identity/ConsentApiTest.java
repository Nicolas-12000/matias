// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

/** REQ-CONSENT: sin aceptar la política vigente, solo el perfil, la exportación y el borrado. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "matias.consent.current-version=2026-12")
@AutoConfigureMockMvc
class ConsentApiTest {

  @Autowired MockMvc mvc;

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static String accept(String version) {
    return "{\"version\":\"%s\"}".formatted(version);
  }

  @Test
  void dataRoutesAreRefusedUntilThePolicyIsAccepted() throws Exception {
    RequestPostProcessor me = user("consent-" + UUID.randomUUID());

    mvc.perform(get("/v1/me").with(me))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.consent.accepted").value(false))
        .andExpect(jsonPath("$.consent.requiredVersion").value("2026-12"));
    mvc.perform(get("/v1/sync/pull").with(me))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("CONSENT_REQUIRED"));

    mvc.perform(
            put("/v1/me/consent")
                .with(me)
                .contentType(MediaType.APPLICATION_JSON)
                .content(accept("2026-12")))
        .andExpect(status().isNoContent());
    // Repetirlo deja el mismo resultado.
    mvc.perform(
            put("/v1/me/consent")
                .with(me)
                .contentType(MediaType.APPLICATION_JSON)
                .content(accept("2026-12")))
        .andExpect(status().isNoContent());

    mvc.perform(get("/v1/sync/pull").with(me)).andExpect(status().isOk());
    mvc.perform(get("/v1/me").with(me))
        .andExpect(jsonPath("$.consent.accepted").value(true))
        .andExpect(jsonPath("$.consent.version").value("2026-12"));
  }

  @Test
  void anotherVersionIsRejectedAndDoesNotCount() throws Exception {
    RequestPostProcessor me = user("consent-" + UUID.randomUUID());

    mvc.perform(
            put("/v1/me/consent")
                .with(me)
                .contentType(MediaType.APPLICATION_JSON)
                .content(accept("1999-01")))
        .andExpect(status().isUnprocessableContent())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    mvc.perform(get("/v1/sync/stats").with(me)).andExpect(status().isForbidden());
  }

  @Test
  void exportAndDeletionNeverDependOnConsent() throws Exception {
    RequestPostProcessor me = user("consent-" + UUID.randomUUID());

    mvc.perform(get("/v1/me/export").with(me)).andExpect(status().isOk());
    mvc.perform(delete("/v1/me").with(me)).andExpect(status().isNoContent());
  }

  @Test
  void healthNeverNeedsConsent() throws Exception {
    mvc.perform(get("/v1/health")).andExpect(status().isOk());
  }
}
