// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

import java.security.SecureRandom;

/** Código de soporte corto (MAT-XXXXXX) que une el log técnico con el mensaje del usuario. */
public final class ErrorId {

  // Crockford base32: sin I, L, O ni U para que no se confundan al dictarlos.
  private static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  private static final SecureRandom RANDOM = new SecureRandom();

  private ErrorId() {}

  public static String next() {
    StringBuilder id = new StringBuilder("MAT-");
    for (int i = 0; i < 6; i++) {
      id.append(ALPHABET.charAt(RANDOM.nextInt(ALPHABET.length())));
    }
    return id.toString();
  }
}
