// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.routines.domain.RoutineDetail;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class GetPublicRoutine {

  private final RoutineRepository repository;

  GetPublicRoutine(RoutineRepository repository) {
    this.repository = repository;
  }

  @Transactional(readOnly = true)
  public RoutineDetail execute(UUID id) {
    return repository.findPublic(id).orElseThrow(() -> notFound(id));
  }

  static NotFoundException notFound(UUID id) {
    return new NotFoundException(
        ErrorCode.ROUTINE_NOT_FOUND, "Routine " + id + " is not public or does not exist");
  }
}
