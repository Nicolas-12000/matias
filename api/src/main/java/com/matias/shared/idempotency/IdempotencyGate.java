// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.idempotency;

import java.util.UUID;
import java.util.function.Supplier;

/**
 * Categoría C de AGENTS.md §7: la misma llave con el mismo cuerpo devuelve la misma respuesta; con
 * otro cuerpo falla con IDEMPOTENCY_KEY_REUSED. La implementación vive en el módulo `sync`.
 */
public interface IdempotencyGate {

  StoredResponse run(UUID ownerId, String key, String requestHash, Supplier<StoredResponse> action);
}
