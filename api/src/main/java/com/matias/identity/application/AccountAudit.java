// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Auditoría de las acciones del admin sobre cuentas: quién, qué y a quién. Sin correos ni datos de
 * entrenamiento.
 */
@Component
public class AccountAudit {

  private static final Logger log = LoggerFactory.getLogger("com.matias.audit");

  public void record(String actorSubject, String action, String targetSubject) {
    log.info("audit actor={} action={} target={}", actorSubject, action, targetSubject);
  }
}
