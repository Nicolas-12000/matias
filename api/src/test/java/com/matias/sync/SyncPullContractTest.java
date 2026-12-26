// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.body.infrastructure.JdbcBodyChangeSource;
import com.matias.catalog.infrastructure.JdbcCatalogChangeSource;
import com.matias.routines.infrastructure.JdbcRoutineChangeSource;
import com.matias.training.infrastructure.JdbcTrainingChangeSource;
import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

/** Los campos que el pull envía por entidad deben ser exactamente los que declara el contrato. */
class SyncPullContractTest {

  private static final Pattern BRANCH =
      Pattern.compile("'(\\w+)' AS entity.*?jsonb_build_object\\((.*?)\\) AS data", Pattern.DOTALL);

  private static final Pattern KEY = Pattern.compile("'(\\w+)',");

  @Test
  @SuppressWarnings("unchecked")
  void fieldsSentByEachEntityMatchTheContract() throws IOException {
    Map<String, Set<String>> sent = new java.util.HashMap<>();
    for (String sql :
        new String[] {
          JdbcRoutineChangeSource.CHANGES,
          JdbcTrainingChangeSource.CHANGES,
          JdbcBodyChangeSource.CHANGES
        }) {
      Matcher branch = BRANCH.matcher(sql);
      while (branch.find()) {
        sent.put(branch.group(1), keys(branch.group(2)));
      }
    }
    Set<String> exercise = keys(firstBuildObject(JdbcCatalogChangeSource.CHANGES));
    exercise.add("muscles");
    sent.put("personalExercise", exercise);
    sent.put("globalExercise", exercise);

    Map<String, Object> schemas;
    try (Reader reader = Files.newBufferedReader(Path.of("..", "contracts", "openapi.yaml"))) {
      Map<String, Object> contract = new Yaml().load(reader);
      schemas =
          (Map<String, Object>) ((Map<String, Object>) contract.get("components")).get("schemas");
    }
    for (var entry : sent.entrySet()) {
      String name = entry.getKey();
      Map<String, Object> change =
          (Map<String, Object>)
              schemas.get("SyncChange" + Character.toUpperCase(name.charAt(0)) + name.substring(1));
      assertThat(change).as("contract schema for " + name).isNotNull();
      String ref =
          (String)
              ((Map<String, Object>) ((Map<String, Object>) change.get("properties")).get("data"))
                  .get("$ref");
      Map<String, Object> data =
          (Map<String, Object>) schemas.get(ref.substring(ref.lastIndexOf('/') + 1));
      Set<String> declared = new TreeSet<>(((Map<String, Object>) data.get("properties")).keySet());
      assertThat(entry.getValue()).as("fields of " + name).isEqualTo(declared);
    }
    assertThat(sent).hasSize(16);
  }

  private static String firstBuildObject(String sql) {
    int start = sql.indexOf("jsonb_build_object(") + "jsonb_build_object(".length();
    return sql.substring(start, sql.indexOf("'muscles'", start));
  }

  private static Set<String> keys(String buildObjectArgs) {
    Set<String> keys = new TreeSet<>();
    Matcher m = KEY.matcher(buildObjectArgs);
    while (m.find()) {
      keys.add(m.group(1));
    }
    return keys;
  }
}
