// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.routines.api.RoutineRows;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.AccountSync;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncPage;
import com.matias.sync.api.SyncResult;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Un entrenador lee los datos de su entrenado y edita su rutina, con el mismo sync de siempre. */
@Service
public class CoachSyncOrchestrator {

  private static final Set<String> EDITABLE = Set.of("routine", "routineDay", "routineExercise");

  /**
   * El motivo de una pausa puede ser una enfermedad y los ajustes llevan el género: no se entregan.
   */
  private static final Set<String> HIDDEN = Set.of("pausePeriod", "profileSettings");

  private final CoachAccess access;
  private final AccountSync sync;
  private final RoutineRows rows;
  private final CoachChanges changes;

  CoachSyncOrchestrator(
      CoachAccess access, AccountSync sync, RoutineRows rows, CoachChanges changes) {
    this.access = access;
    this.sync = sync;
    this.rows = rows;
    this.changes = changes;
  }

  public SyncPage pull(UUID coachId, UUID athleteId, String cursor) {
    access.require(coachId, athleteId);
    SyncPage page = sync.pull(athleteId, cursor);
    return new SyncPage(
        page.changes().stream().filter(c -> !HIDDEN.contains(c.entity())).toList(),
        page.nextCursor(),
        page.hasMore());
  }

  public List<SyncResult> push(UUID coachId, UUID athleteId, List<SyncOperation> operations) {
    if (operations.stream()
        .anyMatch(op -> op == null || op.entity() == null || !EDITABLE.contains(op.entity()))) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "A coach only edits the routine");
    }
    return sync.push(
        athleteId, operations, new AuditedEdit(coachId, athleteId, access, rows, changes));
  }
}
