// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.account;

import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * DSQL deja modificar 3.000 filas por transacción: un borrado que puede pasar de ahí va por tandas,
 * cada una en su transacción. La sentencia limita sus filas con {@code :batch} y quien llama no
 * abre una transacción que las junte.
 */
public final class Batches {

  private static final int SIZE = 1000;

  private Batches() {}

  public static void delete(JdbcClient.StatementSpec statement) {
    int deleted;
    do {
      deleted = statement.param("batch", SIZE).update();
    } while (deleted >= SIZE);
  }
}
