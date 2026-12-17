// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;

/**
 * Todo usuario autenticado es USER; el grupo "admin" del token agrega ADMIN. El rol nunca se guarda
 * en la base.
 */
public final class JwtRolesConverter implements Converter<Jwt, Collection<GrantedAuthority>> {

  static final String ADMIN_GROUP = "admin";

  private final String rolesClaim;

  public JwtRolesConverter(String rolesClaim) {
    this.rolesClaim = rolesClaim;
  }

  @Override
  public Collection<GrantedAuthority> convert(Jwt jwt) {
    List<GrantedAuthority> authorities = new ArrayList<>();
    authorities.add(new SimpleGrantedAuthority("ROLE_USER"));
    List<String> groups = jwt.getClaimAsStringList(rolesClaim);
    if (groups != null && groups.contains(ADMIN_GROUP)) {
      authorities.add(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }
    return authorities;
  }
}
