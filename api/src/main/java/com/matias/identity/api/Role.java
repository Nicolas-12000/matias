// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.api;

import java.util.Collection;

public enum Role {
  USER,
  ADMIN;

  /** El rol más alto presente en las autoridades del token ("ROLE_ADMIN" gana a "ROLE_USER"). */
  public static Role fromAuthorityNames(Collection<String> authorities) {
    return authorities.contains("ROLE_ADMIN") ? ADMIN : USER;
  }
}
