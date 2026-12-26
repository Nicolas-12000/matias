// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.InviteCode;
import java.time.Instant;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CreateInviteCode {

  public record Created(String code, Instant expiresAt) {}

  private final InviteCodes codes;

  CreateInviteCode(InviteCodes codes) {
    this.codes = codes;
  }

  @Transactional
  public Created execute(UUID athleteId) {
    InviteCode code = InviteCode.random();
    return new Created(code.value(), codes.save(athleteId, code));
  }
}
