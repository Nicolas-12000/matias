// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

@AnalyzeClasses(packages = "com.matias", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

  // Portabilidad (AGENTS.md §11): dominio y casos de uso no conocen SDKs de nube.
  @ArchTest
  static final ArchRule domainAndApplicationHaveNoCloudSdk =
      noClasses()
          .that()
          .resideInAnyPackage("..domain..", "..application..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("software.amazon..")
          .allowEmptyShould(true);

  // Fronteras de módulo: un módulo solo usa el paquete api de otro.
  @Test
  void moduleBoundariesHold() {
    ApplicationModules.of(ApiApplication.class).verify();
  }
}
