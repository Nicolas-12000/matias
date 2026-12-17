// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.infrastructure;

import com.matias.body.application.BodyWeightRepository;
import com.matias.body.domain.BodyWeightReading;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcBodyWeightRepository implements BodyWeightRepository {

  // Gana el clientUpdatedAt más reciente; por eso la condición <= en cada escritura.
  static final String UPDATE_BY_ID =
      """
      UPDATE body_entries
      SET local_date = :day, weight_kg = :kg, deleted_at = NULL,
          client_updated_at = :clientAt, updated_at = now()
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt
      """;

  static final String OWNER_OF = "SELECT owner_id FROM body_entries WHERE id = :id";

  static final String INSERT =
      """
      INSERT INTO body_entries (id, owner_id, local_date, weight_kg, client_updated_at)
      VALUES (:id, :owner, :day, :kg, :clientAt)
      ON CONFLICT (owner_id, local_date) WHERE deleted_at IS NULL DO UPDATE
      SET weight_kg = EXCLUDED.weight_kg, client_updated_at = EXCLUDED.client_updated_at,
          updated_at = now()
      WHERE body_entries.client_updated_at <= EXCLUDED.client_updated_at
      """;

  static final String DELETE =
      """
      UPDATE body_entries
      SET deleted_at = now(), updated_at = now(), client_updated_at = :clientAt
      WHERE id = :id AND owner_id = :owner AND client_updated_at <= :clientAt AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcBodyWeightRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public boolean upsert(UUID ownerId, UUID id, BodyWeightReading reading, Instant clientUpdatedAt) {
    var at = Timestamp.from(clientUpdatedAt);
    int updated =
        jdbc.sql(UPDATE_BY_ID)
            .param("id", id)
            .param("owner", ownerId)
            .param("day", reading.localDate())
            .param("kg", reading.weightKg())
            .param("clientAt", at)
            .update();
    if (updated > 0) {
      return true;
    }
    // 0 filas: no existe, es más viejo que lo guardado o es de otro dueño.
    var owner = jdbc.sql(OWNER_OF).param("id", id).query(UUID.class).optional();
    if (owner.isPresent()) {
      return owner.get().equals(ownerId);
    }
    jdbc.sql(INSERT)
        .param("id", id)
        .param("owner", ownerId)
        .param("day", reading.localDate())
        .param("kg", reading.weightKg())
        .param("clientAt", at)
        .update();
    return true;
  }

  @Override
  public void delete(UUID ownerId, UUID id, Instant clientUpdatedAt) {
    jdbc.sql(DELETE)
        .param("id", id)
        .param("owner", ownerId)
        .param("clientAt", Timestamp.from(clientUpdatedAt))
        .update();
  }
}
