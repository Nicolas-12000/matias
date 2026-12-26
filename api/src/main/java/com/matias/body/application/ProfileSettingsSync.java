// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.application;

import com.matias.body.domain.ProfileSettingsData;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.api.SyncPayloads;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Entidad de sync "profileSettings": una por persona, con el id del dueño (REQ-SETTINGS). */
@Service
class ProfileSettingsSync implements SyncOperationHandler {

  private final BodySyncStore store;

  private final SyncPayloads payloads;

  ProfileSettingsSync(BodySyncStore store, SyncPayloads payloads) {
    this.store = store;
    this.payloads = payloads;
  }

  @Override
  public Set<String> entities() {
    return Set.of("profileSettings");
  }

  @Override
  public void apply(UUID owner, SyncOperation op) {
    if (!owner.equals(op.entityId())) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "profileSettings entityId must be the user's own id");
    }
    if (op.action() == SyncAction.DELETE) {
      store.deleteSettings(owner, op.clientUpdatedAt());
      return;
    }
    ProfileSettingsData data = payloads.read(op, ProfileSettingsData.class);
    data.validate();
    store.upsertSettings(owner, op.clientUpdatedAt(), data);
  }
}
