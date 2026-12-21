// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import com.matias.identity.domain.AdminSafeguards;
import org.springframework.stereotype.Service;

/**
 * Desactiva o reactiva una cuenta. Al desactivar se cierran sus sesiones y sus tokens vigentes
 * dejan de valer (filtro 2); los datos se conservan. Repetirlo deja el mismo resultado.
 */
@Service
public class SetAccountEnabled {

  private final IdentityProviderAdmin provider;
  private final IdentityUsers users;
  private final AccountAudit audit;

  SetAccountEnabled(IdentityProviderAdmin provider, IdentityUsers users, AccountAudit audit) {
    this.provider = provider;
    this.users = users;
    this.audit = audit;
  }

  public ProviderAccount execute(String actorSubject, String targetSubject, boolean enabled) {
    AdminSafeguards.requireNotSelf(actorSubject, targetSubject);
    provider.findUser(targetSubject).orElseThrow(AccountNotFound::of);
    provider.setEnabled(targetSubject, enabled);
    users.setDisabled(targetSubject, !enabled);
    audit.record(actorSubject, enabled ? "ENABLE" : "DISABLE", targetSubject);
    return provider.findUser(targetSubject).orElseThrow();
  }
}
