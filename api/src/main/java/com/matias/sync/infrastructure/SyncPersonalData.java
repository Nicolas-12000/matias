// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.shared.account.Batches;
import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Las huellas del sync (operaciones aplicadas y llaves de idempotencia) se borran con la cuenta.
 */
@Component
class SyncPersonalData implements PersonalDataPort {

  private static final String DELETE_OPERATIONS =
      "DELETE FROM sync_applied_operations WHERE (owner_id, op_id) IN"
          + " (SELECT owner_id, op_id FROM sync_applied_operations WHERE owner_id = :owner LIMIT :batch)";

  private static final String DELETE_KEYS =
      "DELETE FROM sync_idempotency_keys WHERE owner_id = :owner";

  private final JdbcClient jdbc;

  SyncPersonalData(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<PersonalRow> exportFor(UUID ownerId) {
    return List.of();
  }

  @Override
  public void deleteFor(UUID ownerId) {
    Batches.delete(jdbc.sql(DELETE_OPERATIONS).param("owner", ownerId));
    jdbc.sql(DELETE_KEYS).param("owner", ownerId).update();
  }
}
