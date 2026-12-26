// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;

final class AccountNotFound {

  private AccountNotFound() {}

  static NotFoundException of() {
    return new NotFoundException(ErrorCode.USER_NOT_FOUND, "Unknown account");
  }
}
