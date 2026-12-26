// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.domain;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Algo que un entrenador cambió en la rutina. {@code before} null = la creó; {@code after} null =
 * la borró.
 */
public record CoachChange(
    UUID id,
    UUID coachId,
    String entity,
    UUID entityId,
    Map<String, Object> before,
    Map<String, Object> after,
    Instant changedAt) {}
