// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.application;

import com.matias.sync.api.AccountSync;
import com.matias.sync.api.SyncBatchHook;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncPage;
import com.matias.sync.api.SyncResult;
import com.matias.sync.domain.SyncCursor;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
class AccountSyncOrchestrator implements AccountSync {

  private final SyncPushOrchestrator push;
  private final SyncReadOrchestrator read;

  AccountSyncOrchestrator(SyncPushOrchestrator push, SyncReadOrchestrator read) {
    this.push = push;
    this.read = read;
  }

  @Override
  public List<SyncResult> push(UUID ownerId, List<SyncOperation> operations, SyncBatchHook hook) {
    return push.execute(ownerId, operations, hook).stream()
        .map(r ->
            new SyncResult(
                r.opId(),
                r.applied() ? SyncResult.Status.APPLIED : SyncResult.Status.REJECTED,
                r.code(),
                r.errorId()))
        .toList();
  }

  @Override
  public SyncPage pull(UUID ownerId, String cursor) {
    var page = read.pull(ownerId, SyncCursor.decode(cursor));
    return new SyncPage(page.changes(), page.next().encode(), page.hasMore());
  }
}
