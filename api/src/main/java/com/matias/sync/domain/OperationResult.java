// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.domain;

import com.matias.shared.error.ErrorCode;
import java.util.UUID;

/** Resultado de una operación. En REJECTED hay código y errorId. */
public record OperationResult(UUID opId, boolean applied, ErrorCode code, String errorId) {

  public static OperationResult applied(UUID opId) {
    return new OperationResult(opId, true, null, null);
  }

  public static OperationResult rejected(UUID opId, ErrorCode code, String errorId) {
    return new OperationResult(opId, false, code, errorId);
  }
}
