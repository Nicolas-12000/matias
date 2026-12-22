// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.domain;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Optional;

/** Código de 8 caracteres Crockford base32: unas 10¹² combinaciones (REQ-COACH-1). */
public record InviteCode(String value) {

  private static final int LENGTH = 8;
  private static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  private static final SecureRandom RANDOM = new SecureRandom();

  public static InviteCode random() {
    StringBuilder code = new StringBuilder(LENGTH);
    for (int i = 0; i < LENGTH; i++) {
      code.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
    }
    return new InviteCode(code.toString());
  }

  /** Lo que alguien escribió: sin importar mayúsculas, espacios, guiones ni letras parecidas. */
  public static Optional<InviteCode> parse(String typed) {
    StringBuilder code = new StringBuilder(LENGTH);
    for (char c : typed.toUpperCase(Locale.ROOT).toCharArray()) {
      if (c == '-' || Character.isWhitespace(c)) {
        continue;
      }
      char read = c == 'O' ? '0' : c == 'I' || c == 'L' ? '1' : c;
      if (ALPHABET.indexOf(read) < 0 || code.length() == LENGTH) {
        return Optional.empty();
      }
      code.append(read);
    }
    return code.length() == LENGTH
        ? Optional.of(new InviteCode(code.toString()))
        : Optional.empty();
  }
}
