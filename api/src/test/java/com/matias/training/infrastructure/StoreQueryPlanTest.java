// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.TestcontainersConfiguration;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** Las consultas de escritura de sesiones, gimnasios y perfiles se resuelven con índice (§10.8). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class StoreQueryPlanTest {

  @Autowired DataSource dataSource;

  @Test
  void hotWritePathQueriesUseAnIndex() throws Exception {
    for (String sql :
        List.of(
            JdbcTrainingSyncStore.OPEN_OTHER,
            JdbcTrainingSyncStore.CLOSE_OTHER_OPEN,
            JdbcTrainingSyncStore.LAST_SET_OF,
            JdbcTrainingSyncStore.SESSION_OWNED,
            JdbcTrainingSyncStore.GYM_OWNED,
            JdbcTrainingSyncStore.PROFILE_BY_KEY,
            JdbcTrainingSyncStore.VALUES_CLEAR)) {
      assertThat(plan(sql)).as(sql).noneMatch(l -> l.contains("Seq Scan on"));
    }
  }

  // Con tablas casi vacías Postgres prefiere Seq Scan; se desactiva para ver si hay índice posible.
  private List<String> plan(String sql) throws Exception {
    try (Connection c = dataSource.getConnection();
        Statement s = c.createStatement()) {
      s.execute("SET enable_seqscan = off");
      var lines = new ArrayList<String>();
      String bound =
          sql.replace(":clientAt", "now()")
              .replace(":equipmentType", "'BARBELL'")
              .replace(":unit", "'KG'")
              .replace(":replaceBars", "true")
              .replaceAll(":\\w+", "'0193f6c2-0000-7000-8000-000000000000'::uuid");
      try (ResultSet rs = s.executeQuery("EXPLAIN " + bound)) {
        while (rs.next()) lines.add(rs.getString(1));
      }
      return lines;
    }
  }
}
