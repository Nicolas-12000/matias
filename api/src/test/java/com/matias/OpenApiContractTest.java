// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.shared.error.ErrorCode;
import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.yaml.snakeyaml.Yaml;

/**
 * El contrato manda (AGENTS.md regla 6): cada ruta de {@code contracts/openapi.yaml} existe en el
 * servidor y cada ruta {@code /v1} del servidor está en el contrato.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class OpenApiContractTest {

  private static final Path CONTRACT = Path.of("..", "contracts", "openapi.yaml");

  @Autowired RequestMappingHandlerMapping mappings;

  @SuppressWarnings("unchecked")
  private Map<String, Object> contract() throws IOException {
    try (Reader reader = Files.newBufferedReader(CONTRACT)) {
      return new Yaml().load(reader);
    }
  }

  @Test
  @SuppressWarnings("unchecked")
  void serverRoutesMatchTheContract() throws IOException {
    Set<String> declared = new TreeSet<>();
    ((Map<String, Map<String, Object>>) contract().get("paths"))
        .forEach((path, ops) ->
            ops.keySet().stream()
                .filter(k -> List.of("get", "post", "put", "patch", "delete").contains(k))
                .forEach(m -> declared.add(m.toUpperCase(Locale.ROOT) + " " + normalize(path))));

    Set<String> implemented = new TreeSet<>();
    for (RequestMappingInfo info : mappings.getHandlerMethods().keySet()) {
      Set<String> patterns =
          info.getPathPatternsCondition() == null
              ? Set.of()
              : info.getPathPatternsCondition().getPatternValues();
      for (String pattern : patterns) {
        if (pattern.startsWith("/v1/")) {
          info.getMethodsCondition()
              .getMethods()
              .forEach(m -> implemented.add(m.name() + " " + normalize(pattern)));
        }
      }
    }
    assertThat(implemented).as("server routes vs contract").isEqualTo(declared);
  }

  @Test
  @SuppressWarnings("unchecked")
  void errorCodesInTheContractMatchTheEnum() throws IOException {
    Map<String, Object> schemas =
        (Map<String, Object>) ((Map<String, Object>) contract().get("components")).get("schemas");
    List<String> declared =
        (List<String>) ((Map<String, Object>) schemas.get("ErrorCode")).get("enum");
    assertThat(declared)
        .containsExactlyInAnyOrderElementsOf(
            Arrays.stream(ErrorCode.values()).map(Enum::name).toList());
  }

  private static String normalize(String path) {
    return path.replaceAll("\\{[^}]+}", "{}");
  }
}
