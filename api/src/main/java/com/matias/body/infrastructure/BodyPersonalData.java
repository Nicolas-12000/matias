// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.infrastructure;

import com.matias.sync.api.SyncBackedPersonalData;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Exporta y borra los datos personales de body (AGENTS.md §4, `PersonalDataPort`). */
@Component
class BodyPersonalData extends SyncBackedPersonalData {

  private static final String DELETE_1 =
      "DELETE FROM body_entries WHERE id IN"
          + " (SELECT id FROM body_entries WHERE owner_id = :owner LIMIT :batch)";

  private static final String DELETE_2 = "DELETE FROM body_goals WHERE owner_id = :owner";

  private static final String DELETE_3 = "DELETE FROM body_phases WHERE owner_id = :owner";

  private static final String DELETE_4 =
      "DELETE FROM body_profile_settings WHERE owner_id = :owner";

  BodyPersonalData(JdbcBodyChangeSource source, JdbcClient jdbc) {
    super(source, jdbc, List.of(DELETE_1, DELETE_2, DELETE_3, DELETE_4));
  }
}
