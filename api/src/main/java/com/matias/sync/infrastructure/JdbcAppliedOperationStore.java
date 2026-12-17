// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.shared.error.ErrorCode;
import com.matias.sync.application.AppliedOperationStore;
import com.matias.sync.domain.OperationResult;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcAppliedOperationStore implements AppliedOperationStore {

  static final String FIND =
      """
      SELECT op_id, result, code, error_id FROM sync_applied_operations
      WHERE owner_id = :owner AND op_id = ANY(CAST(:ids AS uuid[]))
      """;

  private static final String INSERT =
      """
      INSERT INTO sync_applied_operations (owner_id, op_id, result, code, error_id)
      VALUES (:owner, :opId, :result, :code, :errorId)
      ON CONFLICT (owner_id, op_id) DO NOTHING
      """;

  private final JdbcClient jdbc;

  private final NamedParameterJdbcTemplate batch;

  JdbcAppliedOperationStore(JdbcClient jdbc, NamedParameterJdbcTemplate batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  @Override
  public Map<UUID, OperationResult> find(UUID ownerId, Collection<UUID> opIds) {
    Map<UUID, OperationResult> found = new HashMap<>();
    jdbc.sql(FIND)
        .param("owner", ownerId)
        .param("ids", opIds.stream().map(UUID::toString).toArray(String[]::new))
        .query((rs, row) -> {
          UUID opId = rs.getObject("op_id", UUID.class);
          boolean applied = "APPLIED".equals(rs.getString("result"));
          found.put(
              opId,
              applied
                  ? OperationResult.applied(opId)
                  : OperationResult.rejected(
                      opId, ErrorCode.valueOf(rs.getString("code")), rs.getString("error_id")));
          return null;
        })
        .list();
    return found;
  }

  @Override
  public void saveAll(UUID ownerId, List<OperationResult> results) {
    if (results.isEmpty()) {
      return;
    }
    SqlParameterSource[] rows =
        results.stream()
            .map(r ->
                new MapSqlParameterSource()
                    .addValue("owner", ownerId)
                    .addValue("opId", r.opId())
                    .addValue("result", r.applied() ? "APPLIED" : "REJECTED")
                    .addValue("code", r.code() == null ? null : r.code().name())
                    .addValue("errorId", r.errorId()))
            .toArray(SqlParameterSource[]::new);
    batch.batchUpdate(INSERT, rows);
  }
}
