// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityProviderAdmin;
import com.matias.identity.domain.AccountStatus;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/**
 * Adaptador local, en memoria: el emisor de prueba no administra usuarios. Sirve para desarrollar y
 * probar sin AWS; con {@code MATIAS_COGNITO_USER_POOL_ID} lo reemplaza el de Cognito. Las cuentas
 * se pierden al reiniciar y no envía correos, así que con un emisor real la API no arranca.
 */
@Component
@ConditionalOnExpression("'${matias.cognito.user-pool-id:}'.isEmpty()")
public class LocalIdentityProviderAdmin implements IdentityProviderAdmin {

  private static final Logger log = LoggerFactory.getLogger(LocalIdentityProviderAdmin.class);

  private final Map<String, ProviderAccount> accounts = new ConcurrentHashMap<>();

  LocalIdentityProviderAdmin(
      @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri:}") String issuer) {
    if (issuer.startsWith("https://")) {
      throw new IllegalStateException(
          "MATIAS_COGNITO_USER_POOL_ID is required with a real issuer: invitations would be lost");
    }
  }

  @Override
  public ProviderAccount createUser(String email, String displayName, Role role) {
    String normalized = email.toLowerCase(java.util.Locale.ROOT);
    boolean taken = accounts.values().stream().anyMatch(a -> a.email().equals(normalized));
    if (taken) {
      throw new RuleViolationException(ErrorCode.USER_ALREADY_EXISTS, "An account already exists");
    }
    var account =
        new ProviderAccount(
            UUID.randomUUID().toString(),
            normalized,
            displayName,
            role,
            AccountStatus.INVITED,
            Instant.now());
    accounts.put(account.subject(), account);
    log.info("Local provider: invitation recorded, nothing is sent");
    return account;
  }

  @Override
  public void resendInvitation(String authSubject) {
    ProviderAccount account = require(authSubject);
    if (account.status() != AccountStatus.INVITED) {
      throw new RuleViolationException(
          ErrorCode.INVITATION_NOT_RESENDABLE, "The account already signed in");
    }
  }

  @Override
  public void setEnabled(String authSubject, boolean enabled) {
    ProviderAccount account = require(authSubject);
    AccountStatus status = enabled ? AccountStatus.ACTIVE : AccountStatus.DISABLED;
    accounts.put(authSubject, with(account, account.role(), status));
  }

  @Override
  public void setRole(String authSubject, Role role) {
    ProviderAccount account = require(authSubject);
    accounts.put(authSubject, with(account, role, account.status()));
  }

  @Override
  public Optional<ProviderAccount> findUser(String authSubject) {
    return Optional.ofNullable(accounts.get(authSubject));
  }

  @Override
  public List<ProviderAccount> listUsers() {
    return accounts.values().stream()
        .sorted(Comparator.comparing(ProviderAccount::createdAt))
        .toList();
  }

  @Override
  public void deleteUser(String authSubject) {
    accounts.remove(authSubject);
  }

  /** Simula el primer ingreso de una cuenta invitada (solo pruebas y desarrollo). */
  public void recordSignIn(String authSubject) {
    ProviderAccount account = require(authSubject);
    if (account.status() == AccountStatus.INVITED) {
      accounts.put(authSubject, with(account, account.role(), AccountStatus.ACTIVE));
    }
  }

  private ProviderAccount require(String authSubject) {
    return findUser(authSubject)
        .orElseThrow(() ->
            new com.matias.shared.error.NotFoundException(
                ErrorCode.USER_NOT_FOUND, "Unknown account"));
  }

  private static ProviderAccount with(ProviderAccount a, Role role, AccountStatus status) {
    return new ProviderAccount(
        a.subject(), a.email(), a.displayName(), role, status, a.createdAt());
  }
}
