// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.infrastructure;

import com.matias.sync.api.SyncBackedPersonalData;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Exporta y borra los datos personales de catalog (AGENTS.md §4, `PersonalDataPort`). */
@Component
class CatalogPersonalData extends SyncBackedPersonalData {

  private static final String DELETE_1 =
      "DELETE FROM catalog_exercise_muscles WHERE exercise_id IN (SELECT id FROM catalog_exercises WHERE owner_id = :owner)";

  private static final String DELETE_2 = "DELETE FROM catalog_exercises WHERE owner_id = :owner";

  CatalogPersonalData(JdbcCatalogChangeSource source, JdbcClient jdbc) {
    super(source, jdbc, List.of(DELETE_1, DELETE_2));
  }
}
