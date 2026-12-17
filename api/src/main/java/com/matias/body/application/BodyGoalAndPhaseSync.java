// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.application;

import com.matias.body.domain.BodyPhaseData;
import com.matias.body.domain.WeightGoalData;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.api.SyncPayloads;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Entidades de sync "weightGoal" (una por usuario) y "bodyPhase". */
@Service
class BodyGoalAndPhaseSync implements SyncOperationHandler {

  private final BodySyncStore store;

  private final SyncPayloads payloads;

  BodyGoalAndPhaseSync(BodySyncStore store, SyncPayloads payloads) {
    this.store = store;
    this.payloads = payloads;
  }

  @Override
  public Set<String> entities() {
    return Set.of("weightGoal", "bodyPhase");
  }

  @Override
  public void apply(UUID owner, SyncOperation op) {
    boolean delete = op.action() == SyncAction.DELETE;
    if ("weightGoal".equals(op.entity())) {
      // La meta es única por usuario: su id es el del dueño, así dos dispositivos no crean dos
      // metas.
      if (!owner.equals(op.entityId())) {
        throw new RuleViolationException(
            ErrorCode.VALIDATION_FAILED, "weightGoal entityId must be the user's own id");
      }
      if (delete) {
        store.deleteGoal(owner, op.clientUpdatedAt());
      } else {
        WeightGoalData data = payloads.read(op, WeightGoalData.class);
        data.validate();
        store.upsertGoal(owner, op.clientUpdatedAt(), data);
      }
      return;
    }
    if (delete) {
      store.deletePhase(owner, op.entityId(), op.clientUpdatedAt());
    } else {
      BodyPhaseData data = payloads.read(op, BodyPhaseData.class);
      data.validate();
      store.upsertPhase(owner, op.entityId(), op.clientUpdatedAt(), data);
    }
  }
}
