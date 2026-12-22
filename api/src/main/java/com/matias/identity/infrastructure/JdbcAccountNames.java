// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.AccountNames;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class JdbcAccountNames implements AccountNames {

  private static final String FIND =
      """
      SELECT id, display_name FROM identity_users
      WHERE id = ANY(CAST(:ids AS uuid[])) AND display_name IS NOT NULL AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcAccountNames(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Map<UUID, String> of(Collection<UUID> userIds) {
    Map<UUID, String> names = new HashMap<>();
    if (!userIds.isEmpty()) {
      jdbc.sql(FIND)
          .param("ids", userIds.stream().distinct().map(UUID::toString).toArray(String[]::new))
          .query(
              (rs, row) -> names.put(rs.getObject("id", UUID.class), rs.getString("display_name")))
          .list();
    }
    return names;
  }
}
