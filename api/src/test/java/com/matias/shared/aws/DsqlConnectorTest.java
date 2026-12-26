// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.sql.Driver;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

class DsqlConnectorTest {

  /** El nombre del conector vive en la configuración: si cambia, se ve aquí y no al publicar. */
  @Test
  void theConfiguredDriverUnderstandsTheAddressTerraformBuilds() throws Exception {
    String config;
    try (var in = getClass().getResourceAsStream("/application-lambda.yaml")) {
      config = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String name =
        Pattern.compile("driver-class-name: (\\S+)")
            .matcher(config)
            .results()
            .findFirst()
            .orElseThrow()
            .group(1);
    Driver driver = (Driver) Class.forName(name).getDeclaredConstructor().newInstance();
    assertThat(driver.acceptsURL("jdbc:aws-dsql:postgresql://abc.dsql.us-east-1.on.aws/postgres"))
        .isTrue();
  }
}
