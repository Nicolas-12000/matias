// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.TestcontainersConfiguration;
import com.matias.body.infrastructure.JdbcBodyChangeSource;
import com.matias.catalog.infrastructure.JdbcCatalogChangeSource;
import com.matias.routines.infrastructure.JdbcRoutineChangeSource;
import com.matias.training.infrastructure.JdbcTrainingChangeSource;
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

/** Las consultas del pull y de los conteos deben poder resolverse con índice (AGENTS.md §10.8). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class SyncQueryPlanTest {

  @Autowired DataSource dataSource;

  @Test
  void pullAndCountQueriesNeverNeedAFullScanOfAGrowingTable() throws Exception {
    for (String sql :
        List.of(
            JdbcRoutineChangeSource.CHANGES,
            JdbcTrainingChangeSource.CHANGES,
            JdbcBodyChangeSource.CHANGES,
            JdbcCatalogChangeSource.CHANGES)) {
      assertThat(plan(sql)).noneMatch(l -> l.contains("Seq Scan on") && !l.contains("muscles"));
    }
    assertThat(plan(JdbcTrainingChangeSource.COUNTS)).noneMatch(l -> l.contains("Seq Scan"));
  }

  // Con tablas casi vacías Postgres prefiere Seq Scan; se desactiva para ver si hay índice posible.
  private List<String> plan(String sql) throws Exception {
    try (Connection c = dataSource.getConnection();
        Statement s = c.createStatement()) {
      s.execute("SET enable_seqscan = off");
      var lines = new ArrayList<String>();
      String bound =
          sql.replace(":ts", "'1970-01-01'::timestamptz")
              .replace(":limit", "501")
              .replaceAll("(?<!:):\\w+", "'0193f6c2-0000-7000-8000-000000000000'::uuid");
      try (ResultSet rs = s.executeQuery("EXPLAIN " + bound)) {
        while (rs.next()) lines.add(rs.getString(1));
      }
      return lines;
    }
  }
}
