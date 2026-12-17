// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

/** Una operación de la outbox del cliente. El payload lo interpreta el manejador de la entidad. */
public record SyncOperation(
    UUID opId,
    String entity,
    SyncAction action,
    UUID entityId,
    Instant clientUpdatedAt,
    JsonNode payload) {}
