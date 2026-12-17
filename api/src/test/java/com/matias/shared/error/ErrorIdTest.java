// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ErrorIdTest {

  @Test
  void hasSupportCodeFormat() {
    // MAT- más 6 caracteres Crockford base32 (sin I, L, O, U)
    assertThat(ErrorId.next()).matches("^MAT-[0-9A-HJKMNP-TV-Z]{6}$");
  }

  @Test
  void rarelyRepeats() {
    Set<String> ids = new HashSet<>();
    for (int i = 0; i < 1000; i++) {
      ids.add(ErrorId.next());
    }
    assertThat(ids).hasSizeGreaterThan(990);
  }
}
