// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.util.List;
import java.util.UUID;

/**
 * Push y pull de una cuenta. Quien llama responde por el permiso: el dueño sale del token o, para
 * un entrenador, de un vínculo activo.
 */
public interface AccountSync {

  List<SyncResult> push(UUID ownerId, List<SyncOperation> operations, SyncBatchHook hook);

  SyncPage pull(UUID ownerId, String cursor);
}
