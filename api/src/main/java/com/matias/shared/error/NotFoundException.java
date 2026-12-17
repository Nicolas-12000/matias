// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.error;

/**
 * Recurso inexistente o ajeno: siempre 404, nunca 403, para no revelar que existe (AGENTS.md §8).
 */
public final class NotFoundException extends MatiasException {

  public NotFoundException(ErrorCode code, String logMessage) {
    super(code, logMessage);
  }
}
