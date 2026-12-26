// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.matias.shared.error.ErrorCode;
import java.util.UUID;

/** Resultado de una operación del push, tal como viaja al cliente. */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record SyncResult(UUID opId, Status status, ErrorCode code, String errorId) {

  public enum Status {
    APPLIED,
    REJECTED
  }
}
