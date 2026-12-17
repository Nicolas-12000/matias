// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeleteSubscription {

  private final NotificationsRepository repository;

  DeleteSubscription(NotificationsRepository repository) {
    this.repository = repository;
  }

  /** Categoría D. Una suscripción ajena o inexistente es 404, sin revelar cuál. */
  @Transactional
  public void execute(UUID ownerId, UUID subscriptionId) {
    if (!repository.deleteSubscription(ownerId, subscriptionId)) {
      throw new NotFoundException(
          ErrorCode.RESOURCE_NOT_FOUND, "Subscription " + subscriptionId + " not found for owner");
    }
  }
}
