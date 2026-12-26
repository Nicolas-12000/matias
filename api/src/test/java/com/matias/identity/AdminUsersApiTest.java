// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.matias.TestcontainersConfiguration;
import com.matias.identity.infrastructure.LocalIdentityProviderAdmin;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/** Alta por invitación y administración de cuentas (AGENTS.md §2, «Cuentas y registro cerrado»). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class AdminUsersApiTest {

  @Autowired MockMvc mvc;

  @Autowired LocalIdentityProviderAdmin provider;

  private static RequestPostProcessor admin(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
  }

  private static RequestPostProcessor user(String sub) {
    return jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
  }

  private static String invite(String email, String role) {
    return "{\"email\":\"%s\",\"displayName\":\"Ana\",\"role\":\"%s\"}".formatted(email, role);
  }

  private ResultActions inviteAs(String adminSub, String key, String body) throws Exception {
    return mvc.perform(
        post("/v1/admin/users")
            .with(admin(adminSub))
            .header("Idempotency-Key", key)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body));
  }

  private String invited(String adminSub) throws Exception {
    String email = "a" + UUID.randomUUID() + "@example.com";
    String body =
        inviteAs(adminSub, UUID.randomUUID().toString(), invite(email, "USER"))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return JsonPath.read(body, "$.id");
  }

  @Test
  void anAdminInvitesAnAccountAndRepeatingTheKeyReturnsTheSameOne() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    String key = UUID.randomUUID().toString();
    String email = "ana-" + UUID.randomUUID() + "@example.com";
    inviteAs(adminSub, key, invite(email, "USER"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.status").value("INVITED"))
        .andExpect(jsonPath("$.role").value("USER"))
        .andExpect(jsonPath("$.email").value(email));
    inviteAs(adminSub, key, invite(email, "USER")).andExpect(status().isCreated());
    inviteAs(adminSub, UUID.randomUUID().toString(), invite(email, "USER"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("USER_ALREADY_EXISTS"));
  }

  @Test
  void invitingNeedsAnIdempotencyKeyAndAValidBody() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    mvc.perform(
            post("/v1/admin/users")
                .with(admin(adminSub))
                .contentType(MediaType.APPLICATION_JSON)
                .content(invite("x@example.com", "USER")))
        .andExpect(status().isUnprocessableContent());
    inviteAs(adminSub, UUID.randomUUID().toString(), invite("not-an-email", "USER"))
        .andExpect(status().isUnprocessableContent());
    inviteAs(adminSub, UUID.randomUUID().toString(), invite("a@example.com", "OWNER"))
        .andExpect(status().isUnprocessableContent());
  }

  @Test
  void aRegularUserCannotTouchAnyAdminRoute() throws Exception {
    RequestPostProcessor ana = user("ana-" + UUID.randomUUID());
    mvc.perform(get("/v1/admin/users").with(ana)).andExpect(status().isForbidden());
    mvc.perform(post("/v1/admin/users/x/disable").with(ana)).andExpect(status().isForbidden());
    mvc.perform(delete("/v1/admin/users/x").with(ana)).andExpect(status().isForbidden());
    mvc.perform(get("/v1/admin/users")).andExpect(status().isUnauthorized());
  }

  @Test
  void theListShowsInvitedAccountsWithoutTrainingData() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    String id = invited(adminSub);
    mvc.perform(get("/v1/admin/users").with(admin(adminSub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items[?(@.id=='%s')].status".formatted(id)).value("INVITED"));
  }

  @Test
  void resendingWorksWhileInvitedAndNotAfterTheFirstSignIn() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    String id = invited(adminSub);
    mvc.perform(
            post("/v1/admin/users/" + id + "/resend-invitation")
                .with(admin(adminSub))
                .header("Idempotency-Key", UUID.randomUUID().toString()))
        .andExpect(status().isOk());
    provider.recordSignIn(id);
    mvc.perform(
            post("/v1/admin/users/" + id + "/resend-invitation")
                .with(admin(adminSub))
                .header("Idempotency-Key", UUID.randomUUID().toString()))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("INVITATION_NOT_RESENDABLE"));
  }

  @Test
  void aDisabledAccountIsRefusedEvenWithAValidTokenUntilEnabled() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    String id = invited(adminSub);
    mvc.perform(get("/v1/me").with(user(id))).andExpect(status().isOk());
    mvc.perform(post("/v1/admin/users/" + id + "/disable").with(admin(adminSub)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.status").value("DISABLED"));
    mvc.perform(get("/v1/me").with(user(id)))
        .andExpect(status().isForbidden())
        .andExpect(jsonPath("$.code").value("USER_DISABLED"));
    mvc.perform(post("/v1/admin/users/" + id + "/enable").with(admin(adminSub)))
        .andExpect(status().isOk());
    mvc.perform(get("/v1/me").with(user(id))).andExpect(status().isOk());
  }

  @Test
  void anAdminCannotActOnItselfAndUnknownAccountsAre404() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    mvc.perform(post("/v1/admin/users/" + adminSub + "/disable").with(admin(adminSub)))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.code").value("ADMIN_SELF_ACTION_FORBIDDEN"));
    mvc.perform(delete("/v1/admin/users/" + adminSub).with(admin(adminSub)))
        .andExpect(status().isConflict());
    mvc.perform(
            put("/v1/admin/users/" + adminSub + "/role")
                .with(admin(adminSub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"USER\"}"))
        .andExpect(status().isConflict());
    mvc.perform(post("/v1/admin/users/nobody/disable").with(admin(adminSub)))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("USER_NOT_FOUND"));
  }

  @Test
  void changingTheRoleAndDeletingTheAccount() throws Exception {
    String adminSub = "admin-" + UUID.randomUUID();
    String id = invited(adminSub);
    mvc.perform(
            put("/v1/admin/users/" + id + "/role")
                .with(admin(adminSub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"ADMIN\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.role").value("ADMIN"));
    mvc.perform(delete("/v1/admin/users/" + id).with(admin(adminSub)))
        .andExpect(status().isNoContent());
    mvc.perform(post("/v1/admin/users/" + id + "/disable").with(admin(adminSub)))
        .andExpect(status().isNotFound());
  }

  @Test
  void aUserChangesItsOwnNameAndZoneButNothingElse() throws Exception {
    String sub = "me-" + UUID.randomUUID();
    mvc.perform(
            patch("/v1/me")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"displayName\":\"Luz\",\"timeZone\":\"America/Bogota\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.displayName").value("Luz"))
        .andExpect(jsonPath("$.timeZone").value("America/Bogota"));
    mvc.perform(
            patch("/v1/me")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"timeZone\":\"Mars/Base\"}"))
        .andExpect(status().isUnprocessableContent());
    mvc.perform(
            patch("/v1/me")
                .with(user(sub))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"role\":\"ADMIN\"}"))
        .andExpect(status().isUnprocessableContent());
  }
}
