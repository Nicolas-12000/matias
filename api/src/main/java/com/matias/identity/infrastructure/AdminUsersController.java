// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.Role;
import com.matias.identity.application.ChangeAccountRole;
import com.matias.identity.application.DeleteAccount;
import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import com.matias.identity.application.IdentityUsers;
import com.matias.identity.application.InviteAccount;
import com.matias.identity.application.ListAccounts;
import com.matias.identity.application.ResendInvitation;
import com.matias.identity.application.SetAccountEnabled;
import com.matias.identity.domain.AccountStatus;
import com.matias.shared.idempotency.IdempotentResponses;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administración de cuentas (ADR-006). El admin nunca ve datos de entrenamiento ni define
 * contraseñas.
 */
@RestController
@RequestMapping("/v1/admin/users")
class AdminUsersController {

  record InviteBody(
      @NotBlank @Email @Size(max = 200) String email,
      @NotBlank @Size(max = 60) String displayName,
      @NotNull Role role) {}

  record RoleBody(@NotNull Role role) {}

  record AccountBody(
      String id,
      String email,
      String displayName,
      Role role,
      AccountStatus status,
      Instant createdAt) {
    static AccountBody from(ProviderAccount a) {
      return new AccountBody(
          a.subject(), a.email(), a.displayName(), a.role(), a.status(), a.createdAt());
    }
  }

  record PageBody(List<AccountBody> items, String nextCursor) {}

  private final ListAccounts list;
  private final InviteAccount invite;
  private final ResendInvitation resend;
  private final SetAccountEnabled setEnabled;
  private final ChangeAccountRole changeRole;
  private final DeleteAccount delete;
  private final IdentityUsers users;
  private final IdempotentResponses idempotent;

  AdminUsersController(
      ListAccounts list,
      InviteAccount invite,
      ResendInvitation resend,
      SetAccountEnabled setEnabled,
      ChangeAccountRole changeRole,
      DeleteAccount delete,
      IdentityUsers users,
      IdempotentResponses idempotent) {
    this.list = list;
    this.invite = invite;
    this.resend = resend;
    this.setEnabled = setEnabled;
    this.changeRole = changeRole;
    this.delete = delete;
    this.users = users;
    this.idempotent = idempotent;
  }

  @GetMapping
  PageBody list() {
    return new PageBody(list.execute().stream().map(AccountBody::from).toList(), null);
  }

  @PostMapping
  ResponseEntity<String> invite(
      Authentication auth,
      @RequestHeader(value = "Idempotency-Key", required = false) String key,
      @Valid @RequestBody InviteBody body) {
    return idempotent.run(
        users.idFor(auth.getName()),
        key,
        body,
        201,
        () ->
            AccountBody.from(
                invite.execute(auth.getName(), body.email(), body.displayName(), body.role())));
  }

  @PostMapping("/{id}/resend-invitation")
  ResponseEntity<String> resend(
      Authentication auth,
      @RequestHeader(value = "Idempotency-Key", required = false) String key,
      @PathVariable String id) {
    return idempotent.run(
        users.idFor(auth.getName()),
        key,
        id,
        200,
        () -> AccountBody.from(resend.execute(auth.getName(), id)));
  }

  @PostMapping("/{id}/disable")
  AccountBody disable(Authentication auth, @PathVariable String id) {
    return AccountBody.from(setEnabled.execute(auth.getName(), id, false));
  }

  @PostMapping("/{id}/enable")
  AccountBody enable(Authentication auth, @PathVariable String id) {
    return AccountBody.from(setEnabled.execute(auth.getName(), id, true));
  }

  @PutMapping("/{id}/role")
  AccountBody role(
      Authentication auth, @PathVariable String id, @Valid @RequestBody RoleBody body) {
    return AccountBody.from(changeRole.execute(auth.getName(), id, body.role()));
  }

  @DeleteMapping("/{id}")
  ResponseEntity<Void> delete(Authentication auth, @PathVariable String id) {
    delete.execute(auth.getName(), id);
    return ResponseEntity.noContent().build();
  }
}
