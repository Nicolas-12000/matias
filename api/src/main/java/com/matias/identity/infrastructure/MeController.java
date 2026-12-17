// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityUsers;
import com.matias.identity.domain.IdentityUser;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController {

  record Consent(boolean accepted, String version) {}

  record Me(UUID id, String displayName, String timeZone, Role role, Consent consent) {}

  private final IdentityUsers users;

  MeController(IdentityUsers users) {
    this.users = users;
  }

  @GetMapping("/v1/me")
  Me me(Authentication authentication) {
    // El `sub` y el rol salen siempre del token, nunca de la petición.
    IdentityUser user = users.findOrCreate(authentication.getName());
    Role role =
        Role.fromAuthorityNames(
            authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
    return new Me(
        user.id(),
        user.displayName(),
        user.timeZone(),
        role,
        new Consent(user.consentAccepted(), user.consentVersion()));
  }
}
