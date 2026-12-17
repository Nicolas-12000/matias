// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.notifications.application.PushSender;
import com.matias.notifications.domain.PushSubscription;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/** Adaptador local: sin llaves VAPID configuradas no envía nada, solo deja constancia. */
@Component
@ConditionalOnExpression("'${matias.push.vapid.private-key:}'.isEmpty()")
class LoggingPushSender implements PushSender {

  private static final Logger log = LoggerFactory.getLogger(LoggingPushSender.class);

  @Override
  public Result send(PushSubscription subscription) {
    log.info("Push (not sent, no VAPID adapter) subscription={}", subscription.id());
    return Result.SENT;
  }
}
