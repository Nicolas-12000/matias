// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.AdminSafeguards;
import org.springframework.stereotype.Service;

/** El admin borra una cuenta y sus datos, con el mismo flujo que `DELETE /v1/me`. Irreversible. */
@Service
public class DeleteAccount {

  private final IdentityProviderAdmin provider;
  private final AccountDeletionOrchestrator deletion;
  private final AccountAudit audit;

  DeleteAccount(
      IdentityProviderAdmin provider, AccountDeletionOrchestrator deletion, AccountAudit audit) {
    this.provider = provider;
    this.deletion = deletion;
    this.audit = audit;
  }

  public void execute(String actorSubject, String targetSubject) {
    AdminSafeguards.requireNotSelf(actorSubject, targetSubject);
    provider.findUser(targetSubject).orElseThrow(AccountNotFound::of);
    deletion.execute(targetSubject);
    audit.record(actorSubject, "DELETE", targetSubject);
  }
}
