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

  // Solo identity.infrastructure llama a las APIs de administración de Cognito (ADR-006).
  @ArchTest
  static final ArchRule onlyIdentityInfrastructureUsesCognitoAdmin =
      noClasses()
          .that()
          .resideOutsideOfPackage("com.matias.identity.infrastructure..")
          .should()
          .dependOnClassesThat()
          .resideInAnyPackage("software.amazon.awssdk.services.cognitoidentityprovider..")
          .allowEmptyShould(true);

  // Los controladores no tocan repositorios ni JdbcClient: hablan con un caso de uso.
  @ArchTest
  static final ArchRule controllersDoNotTouchTheDatabase =
      noClasses()
          .that()
          .areAnnotatedWith(org.springframework.web.bind.annotation.RestController.class)
          .should()
          .dependOnClassesThat()
          .haveFullyQualifiedName("org.springframework.jdbc.core.simple.JdbcClient")
          .allowEmptyShould(true);

  // Las transacciones las abren los casos de uso, no los controladores ni el dominio.
  @ArchTest
  static final ArchRule transactionsOnlyInApplication =
      noClasses()
          .that()
          .resideOutsideOfPackages("..application..", "..infrastructure..")
          .should()
          .beAnnotatedWith(org.springframework.transaction.annotation.Transactional.class)
          .allowEmptyShould(true);

  // Fronteras de módulo: un módulo solo usa el paquete api de otro.
  @Test
  void moduleBoundariesHold() {
    ApplicationModules.of(ApiApplication.class).verify();
  }
}
