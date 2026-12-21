// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.application.IdentityProviderAdmin.ProviderAccount;
import org.springframework.stereotype.Service;

/** Reenvía la invitación mientras la cuenta no haya entrado. */
@Service
public class ResendInvitation {

  private final IdentityProviderAdmin provider;
  private final AccountAudit audit;

  ResendInvitation(IdentityProviderAdmin provider, AccountAudit audit) {
    this.provider = provider;
    this.audit = audit;
  }

  public ProviderAccount execute(String actorSubject, String targetSubject) {
    provider.resendInvitation(targetSubject);
    audit.record(actorSubject, "RESEND_INVITATION", targetSubject);
    return provider.findUser(targetSubject).orElseThrow();
  }
}
