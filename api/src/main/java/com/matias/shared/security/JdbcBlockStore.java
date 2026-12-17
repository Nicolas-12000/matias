// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class JdbcBlockStore implements BurstGuard.BlockStore {

  private static final String ACTIVE =
      "SELECT block_key, blocked_until FROM security_blocks WHERE blocked_until > now()";

  private static final String SAVE =
      """
      INSERT INTO security_blocks (block_key, blocked_until) VALUES (:key, :until)
      ON CONFLICT (block_key) DO UPDATE SET blocked_until = GREATEST(security_blocks.blocked_until, :until)
      """;

  private final JdbcClient jdbc;

  JdbcBlockStore(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Map<String, Instant> activeBlocks() {
    Map<String, Instant> active = new HashMap<>();
    jdbc.sql(ACTIVE)
        .query((rs, row) ->
            active.put(rs.getString("block_key"), rs.getTimestamp("blocked_until").toInstant()))
        .list();
    return active;
  }

  @Override
  public void save(String key, Instant until) {
    jdbc.sql(SAVE).param("key", key).param("until", Timestamp.from(until)).update();
  }
}
