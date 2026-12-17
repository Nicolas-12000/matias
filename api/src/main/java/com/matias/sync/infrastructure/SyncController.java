// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.shared.error.ErrorCode;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.application.SyncPushOrchestrator;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/sync")
class SyncController {

  record PushRequest(@NotNull List<SyncOperation> operations) {}

  @JsonInclude(JsonInclude.Include.NON_NULL)
  record ResultBody(String opId, String status, ErrorCode code, String errorId) {}

  record PushResponse(List<ResultBody> results) {}

  private final SyncPushOrchestrator push;

  private final CurrentUserProvider currentUser;

  SyncController(SyncPushOrchestrator push, CurrentUserProvider currentUser) {
    this.push = push;
    this.currentUser = currentUser;
  }

  @PostMapping("/push")
  PushResponse push(@RequestBody @jakarta.validation.Valid PushRequest request) {
    return new PushResponse(
        push.execute(currentUser.current().id(), request.operations()).stream()
            .map(r ->
                new ResultBody(
                    r.opId().toString(),
                    r.applied() ? "APPLIED" : "REJECTED",
                    r.code(),
                    r.errorId()))
            .toList());
  }
}
