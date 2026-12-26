// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.api.AccountProvisioning;
import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import org.springframework.stereotype.Service;

/** El admin invita a una persona; la cuenta nace sin que nadie se registre (ADR-006). */
@Service
public class InviteAccount {

  private final AccountProvisioning provisioning;
  private final IdentityProviderAdmin provider;
  private final AccountAudit audit;

  InviteAccount(
      AccountProvisioning provisioning, IdentityProviderAdmin provider, AccountAudit audit) {
    this.provisioning = provisioning;
    this.provider = provider;
    this.audit = audit;
  }

  public ProviderAccount execute(String actorSubject, String email, String displayName, Role role) {
    var invitation = provisioning.invite(email, displayName, role);
    audit.record(actorSubject, "INVITE", invitation.subject());
    return provider.findUser(invitation.subject()).orElseThrow();
  }
}
