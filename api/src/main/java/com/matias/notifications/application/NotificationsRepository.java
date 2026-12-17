// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.notifications.domain.NotificationPreferences;
import com.matias.notifications.domain.PushSubscription;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Puerto de persistencia del módulo. */
public interface NotificationsRepository {

  void savePreferences(UUID ownerId, NotificationPreferences preferences);

  /** Registra o reemplaza la suscripción de ese navegador y devuelve su id. */
  UUID saveSubscription(UUID ownerId, String endpoint, String p256dh, String auth);

  /** {@code false} si no existe o es de otra persona. */
  boolean deleteSubscription(UUID ownerId, UUID subscriptionId);

  /** Personas con avisos activos. Pocas filas; el filtro por hora se hace en el dominio. */
  Map<UUID, NotificationPreferences> enabledPreferences();

  List<PushSubscription> subscriptionsOf(Collection<UUID> ownerIds);

  void deleteSubscriptionById(UUID subscriptionId);
}
