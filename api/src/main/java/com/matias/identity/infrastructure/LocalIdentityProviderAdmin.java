// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.application.IdentityProviderAdmin;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Adaptador local: el emisor de prueba no administra usuarios. El de Cognito se agrega al desplegar
 * en AWS y reemplaza a este.
 */
@Component
class LocalIdentityProviderAdmin implements IdentityProviderAdmin {

  private static final Logger log = LoggerFactory.getLogger(LocalIdentityProviderAdmin.class);

  @Override
  public void deleteUser(String authSubject) {
    log.info("No identity provider admin configured; nothing to delete at the provider");
  }
}
