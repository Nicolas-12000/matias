// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** Una fila cambiada (o borrada) que viaja al cliente en el pull. */
public record SyncChange(
    String entity, UUID id, Instant updatedAt, boolean deleted, Map<String, Object> data) {}
