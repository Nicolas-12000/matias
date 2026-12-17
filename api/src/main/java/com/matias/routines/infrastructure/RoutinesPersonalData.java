// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.matias.sync.api.SyncBackedPersonalData;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Exporta y borra los datos personales de routines (AGENTS.md §4, `PersonalDataPort`). */
@Component
class RoutinesPersonalData extends SyncBackedPersonalData {

  private static final String DELETE_1 = "DELETE FROM routines_exercises WHERE owner_id = :owner";

  private static final String DELETE_2 = "DELETE FROM routines_days WHERE owner_id = :owner";

  private static final String DELETE_3 = "DELETE FROM routines WHERE owner_id = :owner";

  RoutinesPersonalData(JdbcRoutineChangeSource source, JdbcClient jdbc) {
    super(source, jdbc, List.of(DELETE_1, DELETE_2, DELETE_3));
  }
}
