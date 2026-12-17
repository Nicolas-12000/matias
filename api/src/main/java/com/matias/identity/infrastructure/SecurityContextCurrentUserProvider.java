// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.CurrentUser;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityUsers;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
class SecurityContextCurrentUserProvider implements CurrentUserProvider {

  private final IdentityUsers users;

  SecurityContextCurrentUserProvider(IdentityUsers users) {
    this.users = users;
  }

  @Override
  public CurrentUser current() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
      throw new RuleViolationException(
          ErrorCode.AUTH_TOKEN_EXPIRED, "No authenticated user in the security context");
    }
    Role role =
        Role.fromAuthorityNames(
            auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
    return new CurrentUser(users.findOrCreate(auth.getName()).id(), role);
  }
}
