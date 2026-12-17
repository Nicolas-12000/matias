// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.infrastructure;

import com.matias.sync.api.SyncBackedPersonalData;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Exporta y borra los datos personales de training (AGENTS.md §4, `PersonalDataPort`). */
@Component
class TrainingPersonalData extends SyncBackedPersonalData {

  private static final String DELETE_1 = "DELETE FROM training_set_entries WHERE owner_id = :owner";

  private static final String DELETE_2 = "DELETE FROM training_sessions WHERE owner_id = :owner";

  private static final String DELETE_3 =
      "DELETE FROM training_deload_periods WHERE owner_id = :owner";

  private static final String DELETE_4 =
      "DELETE FROM training_pause_periods WHERE owner_id = :owner";

  private static final String DELETE_5 =
      "DELETE FROM training_exercise_settings WHERE owner_id = :owner";

  TrainingPersonalData(JdbcTrainingChangeSource source, JdbcClient jdbc) {
    super(source, jdbc, List.of(DELETE_1, DELETE_2, DELETE_3, DELETE_4, DELETE_5));
  }
}
