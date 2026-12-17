// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.notifications.domain.NotificationPreferences;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SavePreferences {

  private final NotificationsRepository repository;

  SavePreferences(NotificationsRepository repository) {
    this.repository = repository;
  }

  /** Categoría D: guardar lo mismo dos veces deja el mismo resultado. */
  @Transactional
  public void execute(UUID ownerId, NotificationPreferences preferences) {
    repository.savePreferences(ownerId, preferences);
  }
}
