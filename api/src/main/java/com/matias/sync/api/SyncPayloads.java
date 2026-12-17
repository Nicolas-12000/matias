// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Lee el payload de una operación como un objeto del módulo. Una forma inválida es un rechazo. */
@Component
public class SyncPayloads {

  private final JsonMapper json;

  SyncPayloads(JsonMapper json) {
    this.json = json;
  }

  public <T> T read(SyncOperation op, Class<T> type) {
    if (op.payload() == null || !op.payload().isObject()) {
      throw invalid(op, "needs an object payload");
    }
    try {
      T value = json.treeToValue(op.payload(), type);
      if (value == null) {
        throw invalid(op, "has an empty payload");
      }
      return value;
    } catch (JacksonException | IllegalArgumentException ex) {
      throw invalid(op, "has an invalid payload");
    }
  }

  private static RuleViolationException invalid(SyncOperation op, String what) {
    return new RuleViolationException(ErrorCode.VALIDATION_FAILED, op.entity() + " " + what);
  }
}
