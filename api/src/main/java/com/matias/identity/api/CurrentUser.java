// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.api;

import java.util.UUID;

/** Usuario autenticado de la petición actual. `id` es el dueño (`owner_id`) de sus datos. */
public record CurrentUser(UUID id, Role role) {
}
