// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

/**
 * Mantiene docs/error-catalog.md igual al enum {@link ErrorCode}. Para regenerarlo: {@code ./mvnw
 * test -Dtest=ErrorCatalogTest -Dcatalog.update=true}. También exige un mensaje en español por
 * código en el catálogo i18n del frontend (AGENTS.md §8).
 */
class ErrorCatalogTest {

  private static final Path CATALOG = Path.of("..", "docs", "error-catalog.md");
  private static final Path I18N = Path.of("..", "frontend", "packages", "i18n", "src", "es.ts");

  @Test
  void catalogFileMatchesTheEnum() throws IOException {
    String expected = render();
    if (Boolean.getBoolean("catalog.update")) {
      Files.writeString(CATALOG, expected);
    }
    assertThat(Files.readString(CATALOG))
        .as("docs/error-catalog.md is stale: run with -Dcatalog.update=true")
        .isEqualTo(expected);
  }

  @Test
  void everyErrorCodeHasASpanishMessage() throws IOException {
    String i18n = Files.readString(I18N);
    for (ErrorCode code : ErrorCode.values()) {
      assertThat(i18n)
          .as("missing Spanish message for %s", code)
          .containsPattern("\\b" + code.name() + ":");
    }
  }

  private static String render() {
    StringBuilder md = new StringBuilder();
    md.append("<!-- Generated from ErrorCode by ErrorCatalogTest. Do not edit by hand. -->\n\n");
    md.append("# Error catalog\n\n");
    md.append("| Code | HTTP | Retryable | Title |\n| --- | --- | --- | --- |\n");
    Arrays.stream(ErrorCode.values())
        .forEach(c ->
            md.append(
                "| `%s` | %d | %s | %s |\n"
                    .formatted(
                        c.name(), c.status().value(), c.retryable() ? "yes" : "no", c.title())));
    md.append("\nThe Spanish message for each code lives in `frontend/packages/i18n/src/es.ts`.\n");
    return md.toString();
  }
}
