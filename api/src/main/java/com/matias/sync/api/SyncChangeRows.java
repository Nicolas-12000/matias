// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Convierte las filas de las consultas de pull en {@link SyncChange}. Columnas esperadas: entity,
 * id, updated_at, deleted y data (los campos de la entidad como jsonb). Cada módulo arma `data` con
 * una lista explícita de campos (camelCase, como el push): una columna nueva nunca sale al cliente
 * sin querer.
 */
public final class SyncChangeRows {

  private static final JsonMapper JSON = JsonMapper.builder().build();

  private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {};

  public static final RowMapper<SyncChange> MAPPER = SyncChangeRows::map;

  private SyncChangeRows() {}

  private static SyncChange map(ResultSet rs, int row) throws SQLException {
    return new SyncChange(
        rs.getString("entity"),
        rs.getObject("id", UUID.class),
        rs.getTimestamp("updated_at").toInstant(),
        rs.getBoolean("deleted"),
        JSON.readValue(rs.getString("data"), MAP));
  }
}
