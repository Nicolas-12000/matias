// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.util.List;

/**
 * Lo que rodea a un lote del push, dentro de su misma transacción. Si el lote se reintenta, {@code
 * before} se vuelve a llamar.
 */
public interface SyncBatchHook {

  SyncBatchHook NONE = new SyncBatchHook() {};

  /** Puede ajustar las operaciones, o lanzar para que no se aplique ninguna. */
  default List<SyncOperation> before(List<SyncOperation> batch) {
    return batch;
  }

  default void after() {}
}
