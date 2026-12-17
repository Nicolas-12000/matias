// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.notifications.domain.PushEndpoint;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RegisterSubscription {

  private final NotificationsRepository repository;

  RegisterSubscription(NotificationsRepository repository) {
    this.repository = repository;
  }

  @Transactional
  public UUID execute(UUID ownerId, String endpoint, String p256dh, String auth) {
    PushEndpoint.validate(endpoint);
    return repository.saveSubscription(ownerId, endpoint, p256dh, auth);
  }
}
