// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.infrastructure;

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

/** Cada consulta de catálogo debe poder resolverse con índice (AGENTS.md §10.8). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ExerciseQueryPlanTest {

  @Autowired DataSource dataSource;

  @Test
  void findAndMusclesUseAnIndex() throws Exception {
    assertThat(plan(JdbcExerciseRepository.FIND)).noneMatch(l -> l.contains("Seq Scan"));
    assertThat(plan(JdbcExerciseRepository.MUSCLES)).noneMatch(l -> l.contains("Seq Scan"));
  }

  // Con tablas casi vacías Postgres prefiere Seq Scan; se desactiva para ver si hay índice posible.
  private List<String> plan(String sql) throws Exception {
    try (Connection c = dataSource.getConnection();
        Statement s = c.createStatement()) {
      s.execute("SET enable_seqscan = off");
      var lines = new ArrayList<String>();
      try (ResultSet rs =
          s.executeQuery(
              "EXPLAIN "
                  + sql.replaceAll(":\\w+", "'0193f6c2-0000-7000-8000-000000000000'::uuid"))) {
        while (rs.next()) lines.add(rs.getString(1));
      }
      return lines;
    }
  }
}
