// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Despublica una rutina pública (solo ADMIN, AGENTS.md §2). Repetirla deja el mismo resultado. */
@Service
public class UnpublishRoutine {

  private final RoutineRepository repository;

  UnpublishRoutine(RoutineRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public void execute(UUID routineId) {
    if (!repository.unpublish(routineId)) {
      throw new NotFoundException(
          ErrorCode.ROUTINE_NOT_FOUND, "Routine " + routineId + " does not exist");
    }
  }
}
