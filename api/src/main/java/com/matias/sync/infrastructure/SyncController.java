// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.identity.api.CurrentUserProvider;
import com.matias.sync.api.AccountSync;
import com.matias.sync.api.SyncBatchHook;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncPage;
import com.matias.sync.api.SyncResult;
import com.matias.sync.application.SyncReadOrchestrator;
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

  record PushResponse(List<SyncResult> results) {}

  record StatsResponse(Map<String, Long> counts) {}

  private final AccountSync sync;

  private final SyncReadOrchestrator read;

  private final CurrentUserProvider currentUser;

  SyncController(AccountSync sync, SyncReadOrchestrator read, CurrentUserProvider currentUser) {
    this.sync = sync;
    this.read = read;
    this.currentUser = currentUser;
  }

  @PostMapping("/push")
  PushResponse push(@RequestBody @jakarta.validation.Valid PushRequest request) {
    return new PushResponse(
        sync.push(currentUser.current().id(), request.operations(), SyncBatchHook.NONE));
  }

  @GetMapping("/pull")
  SyncPage pull(@RequestParam(required = false) String cursor) {
    return sync.pull(currentUser.current().id(), cursor);
  }

  @GetMapping("/stats")
  StatsResponse stats() {
    return new StatsResponse(read.stats(currentUser.current().id()));
  }
}
