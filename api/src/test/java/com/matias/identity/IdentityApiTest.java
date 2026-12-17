// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity;

import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
import org.springframework.test.web.servlet.MvcResult;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class IdentityApiTest {

  @Autowired MockMvc mvc;

  private static org.springframework.test.web.servlet.request.RequestPostProcessor user(
      String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static org.springframework.test.web.servlet.request.RequestPostProcessor admin(
      String sub) {
    return jwt()
        .jwt(j -> j.subject(sub))
        .authorities(
            new SimpleGrantedAuthority("ROLE_USER"), new SimpleGrantedAuthority("ROLE_ADMIN"));
  }

  private String idOf(String sub) throws Exception {
    MvcResult result =
        mvc.perform(get("/v1/me").with(user(sub))).andExpect(status().isOk()).andReturn();
    return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
  }

  @Test
  void healthIsPublic() throws Exception {
    mvc.perform(get("/v1/health")).andExpect(status().isOk());
  }

  @Test
  void missingTokenIsAProblemWithAuthCode() throws Exception {
    mvc.perform(get("/v1/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("AUTH_TOKEN_EXPIRED"))
        .andExpect(jsonPath("$.errorId").value(matchesPattern("^MAT-[0-9A-HJKMNP-TV-Z]{6}$")));
  }

  @Test
  void firstCallCreatesTheUserAndLaterCallsReuseIt() throws Exception {
    String sub = "sub-" + UUID.randomUUID();
    mvc.perform(get("/v1/me").with(user(sub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.role").value("USER"))
        .andExpect(jsonPath("$.timeZone").value("America/Bogota"))
        .andExpect(jsonPath("$.consent.accepted").value(false));
    org.assertj.core.api.Assertions.assertThat(idOf(sub)).isEqualTo(idOf(sub));
  }

  @Test
  void differentSubjectsGetDifferentUsers() throws Exception {
    org.assertj.core.api.Assertions.assertThat(idOf("sub-a-" + UUID.randomUUID()))
        .isNotEqualTo(idOf("sub-b-" + UUID.randomUUID()));
  }

  @Test
  void adminRoleComesFromTheToken() throws Exception {
    mvc.perform(get("/v1/me").with(admin("sub-" + UUID.randomUUID())))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.role").value("ADMIN"));
  }

  @Test
  void userCannotUseAdminRoutes() throws Exception {
    mvc.perform(get("/v1/admin/anything").with(user("sub-" + UUID.randomUUID())))
        .andExpect(status().isForbidden())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("AUTH_FORBIDDEN"));
  }

  @Test
  void adminPassesSecurityOnAdminRoutes() throws Exception {
    mvc.perform(get("/v1/admin/anything").with(admin("sub-" + UUID.randomUUID())))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }
}
