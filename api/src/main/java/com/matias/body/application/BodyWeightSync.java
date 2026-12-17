// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.body.application;

import com.matias.body.domain.BodyWeightReading;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** Entidad de sync "bodyWeightEntry" (categoría A: un peso por día). */
@Service
class BodyWeightSync implements SyncOperationHandler {

  record Payload(LocalDate localDate, BigDecimal weightKg) {}

  private final BodyWeightRepository repository;

  private final JsonMapper json;

  BodyWeightSync(BodyWeightRepository repository, JsonMapper json) {
    this.repository = repository;
    this.json = json;
  }

  @Override
  public Set<String> entities() {
    return Set.of("bodyWeightEntry");
  }

  @Override
  public void apply(UUID ownerId, SyncOperation op) {
    if (op.action() == SyncAction.DELETE) {
      repository.delete(ownerId, op.entityId(), op.clientUpdatedAt());
      return;
    }
    Payload payload = read(op);
    BodyWeightReading reading = new BodyWeightReading(payload.localDate(), payload.weightKg());
    reading.validate();
    if (!repository.upsert(ownerId, op.entityId(), reading, op.clientUpdatedAt())) {
      throw new NotFoundException(
          ErrorCode.RESOURCE_NOT_FOUND, "Body entry id belongs to someone else");
    }
  }

  private Payload read(SyncOperation op) {
    if (op.payload() == null || !op.payload().isObject()) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "bodyWeightEntry needs an object payload");
    }
    try {
      return json.treeToValue(op.payload(), Payload.class);
    } catch (JacksonException | IllegalArgumentException ex) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "Invalid bodyWeightEntry payload");
    }
  }
}
