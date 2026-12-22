// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachingLink;
import com.matias.coaching.domain.InviteCode;
import com.matias.identity.api.AccountNames;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RedeemInviteCode {

  private final InviteCodes codes;
  private final FailedRedeems failures;
  private final CoachingLinks links;
  private final AccountNames names;

  RedeemInviteCode(
      InviteCodes codes, FailedRedeems failures, CoachingLinks links, AccountNames names) {
    this.codes = codes;
    this.failures = failures;
    this.links = links;
    this.names = names;
  }

  @Transactional
  public LinkView execute(UUID coachId, String typed) {
    failures.requireAllowed(coachId);
    InviteCode code = InviteCode.parse(typed).orElseThrow(RedeemInviteCode::invalid);
    UUID athleteId =
        codes
            .consume(code, coachId)
            .orElseThrow(() -> {
              failures.record(coachId);
              return invalid();
            });
    CoachingLink link = links.request(athleteId, coachId);
    return LinkView.of(link, coachId, names.of(List.of(athleteId)));
  }

  private static NotFoundException invalid() {
    return new NotFoundException(
        ErrorCode.COACH_CODE_INVALID, "Code is unknown, expired, used or the caller's own");
  }
}
