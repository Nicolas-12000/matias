// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.persistence;

import java.util.HashSet;
import java.util.Set;
import java.util.function.BooleanSupplier;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Comprobaciones que ya dieron que sí en esta transacción: las 60 series de un entreno preguntan
 * una sola vez si la sesión y el ejercicio existen (AGENTS.md §10.8, sin N+1). Solo recuerda los
 * sí, y muere con la transacción: un reintento vuelve a preguntar.
 */
public final class CheckedOnce {

  private CheckedOnce() {}

  public static boolean check(Object key, BooleanSupplier query) {
    if (!TransactionSynchronizationManager.isSynchronizationActive()) {
      return query.getAsBoolean();
    }
    Set<Object> passed = passed();
    if (passed.contains(key)) {
      return true;
    }
    boolean ok = query.getAsBoolean();
    if (ok) {
      passed.add(key);
    }
    return ok;
  }

  /** Tras un borrado, lo que existía puede ya no existir. */
  public static void forget() {
    if (TransactionSynchronizationManager.hasResource(CheckedOnce.class)) {
      passed().clear();
    }
  }

  @SuppressWarnings("unchecked")
  private static Set<Object> passed() {
    Object bound = TransactionSynchronizationManager.getResource(CheckedOnce.class);
    if (bound != null) {
      return (Set<Object>) bound;
    }
    Set<Object> fresh = new HashSet<>();
    TransactionSynchronizationManager.bindResource(CheckedOnce.class, fresh);
    TransactionSynchronizationManager.registerSynchronization(
        new TransactionSynchronization() {
          @Override
          public void afterCompletion(int status) {
            TransactionSynchronizationManager.unbindResourceIfPossible(CheckedOnce.class);
          }
        });
    return fresh;
  }
}
