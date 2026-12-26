// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import com.matias.identity.domain.AdminSafeguards;
import org.springframework.stereotype.Service;

/** Solo un admin cambia el rol de otro; nadie cambia el suyo. */
@Service
public class ChangeAccountRole {

  private final IdentityProviderAdmin provider;
  private final AccountAudit audit;

  ChangeAccountRole(IdentityProviderAdmin provider, AccountAudit audit) {
    this.provider = provider;
    this.audit = audit;
  }

  public ProviderAccount execute(String actorSubject, String targetSubject, Role role) {
    AdminSafeguards.requireNotSelf(actorSubject, targetSubject);
    provider.findUser(targetSubject).orElseThrow(AccountNotFound::of);
    provider.setRole(targetSubject, role);
    audit.record(actorSubject, "CHANGE_ROLE_" + role, targetSubject);
    return provider.findUser(targetSubject).orElseThrow();
  }
}
