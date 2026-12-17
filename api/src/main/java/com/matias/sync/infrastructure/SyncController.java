// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.shared.error.ErrorCode;
import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.application.SyncPushOrchestrator;
import com.matias.sync.application.SyncReadOrchestrator;
import com.matias.sync.domain.SyncCursor;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/sync")
class SyncController {

  record PushRequest(@NotNull List<SyncOperation> operations) {}

  @JsonInclude(JsonInclude.Include.NON_NULL)
  record ResultBody(String opId, String status, ErrorCode code, String errorId) {}

  record PushResponse(List<ResultBody> results) {}

  record PullResponse(List<SyncChange> changes, String nextCursor, boolean hasMore) {}

  record StatsResponse(Map<String, Long> counts) {}

  private final SyncPushOrchestrator push;

  private final SyncReadOrchestrator read;

  private final CurrentUserProvider currentUser;

  SyncController(
      SyncPushOrchestrator push, SyncReadOrchestrator read, CurrentUserProvider currentUser) {
    this.push = push;
    this.read = read;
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

  @GetMapping("/pull")
  PullResponse pull(@RequestParam(required = false) String cursor) {
    var page = read.pull(currentUser.current().id(), SyncCursor.decode(cursor));
    return new PullResponse(page.changes(), page.next().encode(), page.hasMore());
  }

  @GetMapping("/stats")
  StatsResponse stats() {
    return new StatsResponse(read.stats(currentUser.current().id()));
  }
}
