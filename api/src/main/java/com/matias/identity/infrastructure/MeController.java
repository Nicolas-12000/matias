// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.matias.identity.api.Role;
import com.matias.identity.application.AccountDeletionOrchestrator;
import com.matias.identity.application.AccountExportOrchestrator;
import com.matias.identity.application.IdentityUsers;
import com.matias.identity.domain.IdentityUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/me")
class MeController {

  record Consent(boolean accepted, String version, String requiredVersion) {}

  record AcceptConsent(@NotBlank @Size(max = 40) String version) {}

  /** Quitarla exige un null explícito: un cuerpo sin el campo no borra nada. */
  record BirthDate(@JsonProperty(required = true) LocalDate birthDate) {}

  record Me(
      UUID id,
      String displayName,
      LocalDate birthDate,
      String timeZone,
      Role role,
      Consent consent) {}

  /** Solo el nombre visible y la zona horaria; nunca el rol ni el correo. */
  record UpdateMe(@Size(min = 1, max = 60) String displayName, @Size(max = 60) String timeZone) {}

  private final IdentityUsers users;

  private final AccountExportOrchestrator export;

  private final AccountDeletionOrchestrator deletion;

  MeController(
      IdentityUsers users, AccountExportOrchestrator export, AccountDeletionOrchestrator deletion) {
    this.users = users;
    this.export = export;
    this.deletion = deletion;
  }

  @GetMapping("/export")
  AccountExportOrchestrator.Export exportAccount(Authentication authentication) {
    return export.execute(authentication.getName());
  }

  @PutMapping("/consent")
  ResponseEntity<Void> acceptConsent(
      Authentication authentication, @Valid @RequestBody AcceptConsent body) {
    users.acceptConsent(authentication.getName(), body.version());
    return ResponseEntity.noContent().build();
  }

  @PutMapping("/birth-date")
  ResponseEntity<Void> setBirthDate(Authentication authentication, @RequestBody BirthDate body) {
    users.setBirthDate(authentication.getName(), body.birthDate());
    return ResponseEntity.noContent().build();
  }

  @DeleteMapping
  ResponseEntity<Void> deleteAccount(Authentication authentication) {
    deletion.execute(authentication.getName());
    return ResponseEntity.noContent().build();
  }

  @PatchMapping
  Me updateMe(Authentication authentication, @Valid @RequestBody UpdateMe body) {
    users.updateProfile(authentication.getName(), body.displayName(), body.timeZone());
    return me(authentication);
  }

  @GetMapping
  Me me(Authentication authentication) {
    // El `sub` y el rol salen siempre del token, nunca de la petición.
    IdentityUser user = users.findOrCreate(authentication.getName());
    Role role =
        Role.fromAuthorityNames(
            authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
    return new Me(
        user.id(),
        user.displayName(),
        user.birthDate(),
        user.timeZone(),
        role,
        new Consent(users.hasAccepted(user), user.consentVersion(), users.requiredVersion()));
  }
}
