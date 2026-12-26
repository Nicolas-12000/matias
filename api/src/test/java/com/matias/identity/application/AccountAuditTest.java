// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

class AccountAuditTest {

  /** El destino llega en la URL: no puede fingir otra línea en el registro. */
  @Test
  void anIdFromTheUrlCannotStartANewLine() {
    var logger = (Logger) LoggerFactory.getLogger("com.matias.audit");
    var appender = new ListAppender<ILoggingEvent>();
    appender.start();
    logger.addAppender(appender);
    try {
      new AccountAudit().record("admin", "DELETE", "x\r\naudit actor=other");
    } finally {
      logger.detachAppender(appender);
    }
    assertThat(appender.list)
        .singleElement()
        .extracting(ILoggingEvent::getFormattedMessage)
        .isEqualTo("audit actor=admin action=DELETE target=x__audit actor=other");
  }
}
