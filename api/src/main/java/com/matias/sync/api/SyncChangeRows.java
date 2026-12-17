// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Convierte las filas de las consultas de pull en {@link SyncChange}. Columnas esperadas: entity,
 * id, updated_at, deleted y data (la fila completa como jsonb). A los datos se les quitan las
 * columnas de control y los nombres pasan a camelCase, igual que en el push.
 */
public final class SyncChangeRows {

  private static final Set<String> CONTROL =
      Set.of("owner_id", "created_at", "updated_at", "client_updated_at", "deleted_at");

  private static final JsonMapper JSON = JsonMapper.builder().build();

  private static final TypeReference<Map<String, Object>> MAP = new TypeReference<>() {};

  public static final RowMapper<SyncChange> MAPPER = SyncChangeRows::map;

  private SyncChangeRows() {}

  private static SyncChange map(ResultSet rs, int row) throws SQLException {
    Map<String, Object> raw = JSON.readValue(rs.getString("data"), MAP);
    Map<String, Object> data = new LinkedHashMap<>();
    raw.forEach((key, value) -> {
      if (!CONTROL.contains(key)) {
        data.put(camel(key), value);
      }
    });
    return new SyncChange(
        rs.getString("entity"),
        rs.getObject("id", UUID.class),
        rs.getTimestamp("updated_at").toInstant(),
        rs.getBoolean("deleted"),
        data);
  }

  static String camel(String snake) {
    StringBuilder out = new StringBuilder(snake.length());
    boolean up = false;
    for (char c : snake.toCharArray()) {
      if (c == '_') {
        up = true;
      } else {
        out.append(up ? Character.toUpperCase(c) : c);
        up = false;
      }
    }
    return out.toString();
  }
}
