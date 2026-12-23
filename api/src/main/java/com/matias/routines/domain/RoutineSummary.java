// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import java.time.Instant;
import java.util.UUID;

public record RoutineSummary(UUID id, UUID ownerId, String name, Instant updatedAt) {}
