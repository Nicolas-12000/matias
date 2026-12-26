// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.IdentityUser;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class IdentityUsers {

  private static final LocalDate OLDEST_BIRTH_DATE = LocalDate.of(1900, 1, 1);

  private final IdentityUserRepository repository;

  // El sub de un usuario nunca cambia de id: se evita una consulta a la base por petición.
  // shortcut: la caché no se invalida; borrar cuenta (DELETE /v1/me) debe llamar a forget().
  private final ConcurrentHashMap<String, UUID> ids = new ConcurrentHashMap<>();

  /** Política vigente; vacía = sin exigir consentimiento (solo pruebas). */
  private final String requiredVersion;

  // Quién ya aceptó la versión vigente: sin consulta a la base en las peticiones siguientes.
  private final Set<String> consented = ConcurrentHashMap.newKeySet();

  @Autowired
  IdentityUsers(
      IdentityUserRepository repository,
      @Value("${matias.consent.current-version:}") String requiredVersion) {
    this.repository = repository;
    this.requiredVersion = requiredVersion;
  }

  IdentityUsers(IdentityUserRepository repository) {
    this(repository, "");
  }

  /** Versión que la persona debe aceptar, o null si no se exige. */
  public String requiredVersion() {
    return requiredVersion.isEmpty() ? null : requiredVersion;
  }

  public boolean hasAccepted(IdentityUser user) {
    return requiredVersion.isEmpty()
        ? user.consentAccepted()
        : requiredVersion.equals(user.consentVersion());
  }

  /** REQ-CONSENT-3: sin la política vigente aceptada, las rutas de datos responden 403. */
  public void requireConsent(String authSubject) {
    if (requiredVersion.isEmpty() || consented.contains(authSubject)) {
      return;
    }
    if (!hasAccepted(findOrCreate(authSubject))) {
      throw new RuleViolationException(ErrorCode.CONSENT_REQUIRED, "Data policy not accepted");
    }
    consented.add(authSubject);
  }

  /** REQ-CONSENT-2: idempotente; solo se acepta la versión vigente. */
  public void acceptConsent(String authSubject, String version) {
    if (!requiredVersion.isEmpty() && !requiredVersion.equals(version)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Unknown policy version");
    }
    findOrCreate(authSubject);
    repository.acceptConsent(authSubject, version);
    consented.add(authSubject);
  }

  /** Id del dueño para el `sub` del token. Camino caliente: casi siempre sale de memoria. */
  public UUID idFor(String authSubject) {
    return ids.computeIfAbsent(authSubject, sub -> findOrCreate(sub).id());
  }

  /** Cada cuánto se vuelve a consultar si una cuenta sigue activa (filtro 2, §10.3). */
  private static final long DISABLED_CHECK_MILLIS = 30_000;

  private record DisabledCheck(boolean disabled, long checkedAtMillis) {}

  private final ConcurrentHashMap<String, DisabledCheck> disabledChecks = new ConcurrentHashMap<>();

  /** Una cuenta desactivada por el admin no usa ni un token vigente (USER_DISABLED). */
  public void requireActive(String authSubject) {
    long now = System.currentTimeMillis();
    DisabledCheck check = disabledChecks.get(authSubject);
    if (check == null || now - check.checkedAtMillis() > DISABLED_CHECK_MILLIS) {
      check = new DisabledCheck(repository.isDisabled(authSubject), now);
      disabledChecks.put(authSubject, check);
    }
    if (check.disabled()) {
      throw new RuleViolationException(ErrorCode.USER_DISABLED, "Account is disabled");
    }
  }

  /** Marca o desmarca la cuenta como desactivada; surte efecto aquí al instante. */
  public void setDisabled(String authSubject, boolean disabled) {
    findOrCreate(authSubject);
    repository.setDisabled(authSubject, disabled);
    disabledChecks.put(authSubject, new DisabledCheck(disabled, System.currentTimeMillis()));
  }

  /** Nombre visible y zona horaria propios; los campos nulos no se tocan. */
  public IdentityUser updateProfile(String authSubject, String displayName, String timeZone) {
    findOrCreate(authSubject);
    if (timeZone != null && !java.time.ZoneId.getAvailableZoneIds().contains(timeZone)) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Unknown time zone");
    }
    repository.updateProfile(authSubject, displayName, timeZone);
    return findOrCreate(authSubject);
  }

  /** Opcional: null la quita (REQ-ACCOUNT-12). */
  public void setBirthDate(String authSubject, LocalDate date) {
    if (date != null && (date.isBefore(OLDEST_BIRTH_DATE) || date.isAfter(LocalDate.now()))) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "Birth date out of range");
    }
    findOrCreate(authSubject);
    repository.setBirthDate(authSubject, date);
  }

  public void forget(String authSubject) {
    disabledChecks.remove(authSubject);
    ids.remove(authSubject);
    consented.remove(authSubject);
  }

  /** Busca el usuario del `sub` del token y lo crea en el primer acceso. */
  public IdentityUser findOrCreate(String authSubject) {
    return repository
        .findByAuthSubject(authSubject)
        .orElseGet(() -> {
          repository.insertIfAbsent(UUID.randomUUID(), authSubject);
          return repository
              .findByAuthSubject(authSubject)
              // La cuenta existe pero fue borrada: el token sigue vigente hasta vencer.
              .orElseThrow(() ->
                  new RuleViolationException(ErrorCode.AUTH_TOKEN_EXPIRED, "Account was deleted"));
        });
  }

  /** Borra la huella de la cuenta: queda solo el `sub`, sin datos, para que no se re-cree. */
  public void markDeleted(String authSubject) {
    repository.markDeleted(authSubject);
    forget(authSubject);
  }
}
