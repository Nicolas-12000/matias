// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.TreeSet;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Las migraciones de DSQL y las de PostgreSQL deben dejar la misma base (ADR-004): quien agregue
 * una en un dialecto y olvide el otro lo ve aquí. No prueba DSQL: aquí las corre PostgreSQL.
 */
class DsqlSchemaTest {

  private static final String SHAPE =
      """
      SELECT 'column ' || c.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod)
             || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), '')
        FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
        LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
       WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r'
         AND a.attnum > 0 AND NOT a.attisdropped AND c.relname <> 'flyway_schema_history'
      UNION ALL
      SELECT 'constraint ' || conrelid::regclass || ' ' || pg_get_constraintdef(oid) FROM pg_constraint
       WHERE connamespace = 'public'::regnamespace AND contype IN ('p', 'u', 'c', 'f')
         AND conrelid::regclass::text <> 'flyway_schema_history'
      UNION ALL
      SELECT 'index ' || indexdef FROM pg_indexes
       WHERE schemaname = 'public' AND tablename <> 'flyway_schema_history'
      UNION ALL
      SELECT 'exercise ' || id || name || scope || equipment_type || measure || load_direction
             || laterality || coalesce(bodyweight_factor::text, '') FROM catalog_exercises
      UNION ALL
      SELECT 'muscle ' || exercise_id || muscle || role FROM catalog_exercise_muscles
      UNION ALL
      SELECT 'routine ' || id || owner_id || name || visibility FROM routines
      UNION ALL
      SELECT 'day ' || id || routine_id || day_of_week || kind || coalesce(title, '') FROM routines_days
      UNION ALL
      SELECT 'plan ' || (to_jsonb(e) - 'created_at' - 'updated_at' - 'client_updated_at')::text
        FROM routines_exercises e
      """;

  private static final Pattern MODULE = Pattern.compile("db/migration/([a-z]+)/postgres/");

  private static final List<Pattern> DSQL_REJECTS =
      Stream.of(
              "INDEX .*\\b(ASC|DESC)\\b",
              "INDEX .*\\b(USING|CONCURRENTLY)\\b",
              "\\b(small|big)?serial\\b",
              "CREATE (GLOBAL |LOCAL )?(TEMP|TEMPORARY|UNLOGGED|MATERIALIZED|EXTENSION|TYPE)\\b",
              "^(TRUNCATE|VACUUM|BEGIN|COMMIT|DO)\\b",
              "\\bPARTITION BY\\b",
              "ADD (COLUMN )?(?!CONSTRAINT).*\\b(NOT NULL|DEFAULT|CHECK|UNIQUE|PRIMARY KEY|REFERENCES)\\b",
              "ALTER (COLUMN )?\\w+ (SET NOT NULL|(SET DATA )?TYPE)\\b",
              "ADD CONSTRAINT (?!.*(NOT VALID|USING INDEX))",
              "\\b(jsonb?|bytea) (NOT NULL )?(PRIMARY KEY|UNIQUE)\\b")
          .map(p -> Pattern.compile(p, Pattern.CASE_INSENSITIVE))
          .toList();

  @Test
  void bothDialectsLeaveTheSameDatabase() throws Exception {
    try (var db = new PostgreSQLContainer(DockerImageName.parse("postgres:latest"))) {
      db.start();
      try (Connection admin = connect(db, db.getJdbcUrl());
          Statement st = admin.createStatement()) {
        st.execute("CREATE DATABASE dsql");
      }
      Flyway.configure()
          .dataSource(db.getJdbcUrl(), db.getUsername(), db.getPassword())
          .outOfOrder(true)
          .locations(folders())
          .load()
          .migrate();
      String dsqlUrl = db.getJdbcUrl().replace("/" + db.getDatabaseName(), "/dsql");
      try (Connection postgres = connect(db, db.getJdbcUrl());
          Connection dsql = connect(db, dsqlUrl);
          Statement st = dsql.createStatement()) {
        // Dos veces: la publicación puede repetirlas si algo se corta a la mitad.
        for (int time = 0; time < 2; time++) {
          for (String sql : dsqlMigrations()) {
            st.execute(sql.replace("INDEX ASYNC ", "INDEX "));
          }
        }
        // Única diferencia a propósito: DSQL no ordena las llaves de un índice, y PostgreSQL
        // recorre
        // el índice ascendente hacia atrás cuando la consulta pide DESC.
        assertThat(shape(dsql)).isEqualTo(withoutSortOrder(shape(postgres)));
      }
    }
  }

  @Test
  void everyIndexIsBuiltInTheBackground() throws Exception {
    assertThat(String.join("\n", dsqlMigrations()))
        .doesNotContainPattern("INDEX (?!ASYNC IF NOT EXISTS)")
        .doesNotContainPattern("CREATE TABLE (?!IF NOT EXISTS)");
  }

  /** PostgreSQL acepta más que DSQL: esto se ve aquí y no en la publicación (ADR-004). */
  @Test
  void onlySyntaxThatDsqlAccepts() throws Exception {
    for (String sql : dsqlMigrations()) {
      assertThat(unsupported(sql)).isEmpty();
    }
  }

  @Test
  void theSyntaxCheckCatchesWhatDsqlRejects() {
    assertThat(
            List.of(
                "CREATE INDEX ASYNC IF NOT EXISTS i ON t (a DESC);",
                "CREATE INDEX ASYNC IF NOT EXISTS i ON t USING gin (a);",
                "CREATE TABLE IF NOT EXISTS t (a serial);",
                "CREATE TEMP TABLE t (a int);",
                "ALTER TABLE t ADD COLUMN IF NOT EXISTS a int NOT NULL;",
                "ALTER TABLE t ADD COLUMN a int DEFAULT 0;",
                "ALTER TABLE t ALTER COLUMN a SET NOT NULL;",
                "ALTER TABLE t ALTER COLUMN a TYPE text;",
                "ALTER TABLE t ADD CONSTRAINT c CHECK (a > 0);",
                "CREATE TABLE IF NOT EXISTS t (a jsonb PRIMARY KEY);",
                "TRUNCATE t;",
                "CREATE EXTENSION pgcrypto;",
                "BEGIN;"))
        .allSatisfy(sql -> assertThat(unsupported(sql)).isNotEmpty());
    assertThat(unsupported("-- DESC\nINSERT INTO t (a) VALUES ('Row DESC; TRUNCATE');")).isEmpty();
  }

  /** Lo que la guía de DSQL no admite, sin mirar comentarios ni textos entre comillas. */
  private static List<String> unsupported(String migration) {
    String code = migration.replaceAll("--[^\\n]*", "").replaceAll("'(''|[^'])*'", "''");
    return Arrays.stream(code.split(";"))
        .map(statement -> statement.strip().replaceAll("\\s+", " "))
        .filter(statement -> DSQL_REJECTS.stream().anyMatch(p -> p.matcher(statement).find()))
        .toList();
  }

  private static TreeSet<String> withoutSortOrder(TreeSet<String> shape) {
    return shape.stream()
        .map(row -> row.startsWith("index ") ? row.replace(" DESC", "") : row)
        .collect(Collectors.toCollection(TreeSet::new));
  }

  private static Connection connect(PostgreSQLContainer db, String url) throws SQLException {
    return DriverManager.getConnection(url, db.getUsername(), db.getPassword());
  }

  private static String[] folders() throws Exception {
    return Arrays.stream(
            new PathMatchingResourcePatternResolver()
                .getResources("classpath*:db/migration/*/postgres/*.sql"))
        .map(r -> {
          String path = r.toString();
          String module = MODULE.matcher(path).results().findFirst().orElseThrow().group(1);
          return "classpath:db/migration/" + module + "/postgres";
        })
        .distinct()
        .toArray(String[]::new);
  }

  private static List<String> dsqlMigrations() throws Exception {
    var files =
        new PathMatchingResourcePatternResolver()
            .getResources("classpath*:db/migration/*/dsql/*.sql");
    Arrays.sort(files, Comparator.comparing(f -> f.getFilename()));
    assertThat(files).isNotEmpty();
    var all = new java.util.ArrayList<String>();
    for (var file : files) {
      all.add(file.getContentAsString(StandardCharsets.UTF_8));
    }
    return all;
  }

  private static TreeSet<String> shape(Connection db) throws SQLException {
    var rows = new TreeSet<String>();
    try (Statement st = db.createStatement();
        ResultSet rs = st.executeQuery(SHAPE)) {
      while (rs.next()) {
        rows.add(rs.getString(1));
      }
    }
    return rows;
  }
}
