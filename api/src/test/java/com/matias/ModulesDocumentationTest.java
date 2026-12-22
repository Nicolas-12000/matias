// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.modulith.core.ApplicationModule;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/**
 * Verifica la estructura de módulos en cada build y genera su documentación en {@code
 * target/spring-modulith-docs}: diagramas de componentes y la ficha (canvas) de cada módulo.
 */
class ModulesDocumentationTest {

  private static final Logger log = LoggerFactory.getLogger(ModulesDocumentationTest.class);

  private static final List<String> EXPECTED_MODULES =
      List.of(
          "body",
          "catalog",
          "coaching",
          "identity",
          "notifications",
          "routines",
          "sync",
          "training");

  private final ApplicationModules modules = ApplicationModules.of(ApiApplication.class);

  @Test
  void theModuleStructureIsValidAndTheExpectedModulesExist() {
    modules.verify();

    var names =
        modules.stream().map(ApplicationModule::getIdentifier).map(Object::toString).toList();
    log.info("Application modules verified: {}", names);
    modules.forEach(module -> log.info("{}", module.toString(modules)));

    assertThat(names).containsAll(EXPECTED_MODULES);
  }

  @Test
  void writesTheModuleDocumentation() throws Exception {
    new Documenter(modules).writeDocumentation();

    Path docs = Path.of("target", "spring-modulith-docs");
    try (var files = Files.list(docs)) {
      assertThat(files.map(p -> p.getFileName().toString()).toList())
          .anyMatch(name -> name.startsWith("components"))
          .anyMatch(name -> name.startsWith("module-"));
    }
  }
}
