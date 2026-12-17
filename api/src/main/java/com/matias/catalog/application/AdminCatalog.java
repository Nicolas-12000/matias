// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.application;

import com.matias.catalog.domain.Exercise;
import com.matias.catalog.domain.ExerciseDraft;
import com.matias.catalog.domain.ExercisePatch;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Casos de uso del admin sobre el catálogo global. */
@Service
public class AdminCatalog {

  private final ExerciseRepository repository;

  AdminCatalog(ExerciseRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public Exercise create(ExerciseDraft draft) {
    draft.validate();
    return repository.insertGlobal(UUID.randomUUID(), draft);
  }

  @Transactional
  public Exercise update(UUID id, ExercisePatch patch) {
    Exercise current = repository.findGlobal(id).orElseThrow(() -> notFound(id));
    ExerciseDraft merged = patch.applyTo(current.data());
    merged.validate();
    repository.update(id, merged);
    return repository.findGlobal(id).orElseThrow(() -> notFound(id));
  }

  @Transactional
  public void archive(UUID id) {
    if (!repository.archiveGlobal(id)) {
      throw notFound(id);
    }
  }

  private static NotFoundException notFound(UUID id) {
    return new NotFoundException(
        ErrorCode.RESOURCE_NOT_FOUND, "Global exercise " + id + " does not exist");
  }
}
