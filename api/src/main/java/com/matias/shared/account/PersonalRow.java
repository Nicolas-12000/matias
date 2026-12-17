// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.account;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** Una fila de datos personales en la exportación de la cuenta (mismo formato que el pull). */
public record PersonalRow(
    String entity, UUID id, Instant updatedAt, boolean deleted, Map<String, Object> data) {}
