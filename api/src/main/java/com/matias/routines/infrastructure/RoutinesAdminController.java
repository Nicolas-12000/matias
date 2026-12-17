// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.routines.application.UnpublishRoutine;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class RoutinesAdminController {

  private final UnpublishRoutine unpublish;

  RoutinesAdminController(UnpublishRoutine unpublish) {
    this.unpublish = unpublish;
  }

  @PostMapping("/v1/admin/routines/{id}/unpublish")
  ResponseEntity<Void> unpublish(@PathVariable UUID id) {
    unpublish.execute(id);
    return ResponseEntity.noContent().build();
  }
}
