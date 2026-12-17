// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.notifications.domain.PushSubscription;

/** Puerto de envío Web Push. El adaptador real (VAPID) lo implementa la infraestructura. */
public interface PushSender {

  enum Result {
    SENT,
    /** El servicio de push respondió 404 o 410: la suscripción ya no existe y se borra. */
    GONE,
    FAILED
  }

  /**
   * Despierta al navegador sin carga útil: la web arma el texto con sus datos locales (ADR-015).
   */
  Result send(PushSubscription subscription);
}
