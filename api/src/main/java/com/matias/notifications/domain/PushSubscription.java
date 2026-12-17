// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.domain;

import java.util.UUID;

/** Suscripción Web Push de un navegador (estándar VAPID, AGENTS.md §11). */
public record PushSubscription(
    UUID id, UUID ownerId, String endpoint, String p256dh, String auth) {}
