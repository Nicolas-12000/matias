// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.application;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.ErrorId;
import com.matias.shared.error.MatiasException;
import com.matias.shared.error.RuleViolationException;
import com.matias.shared.persistence.CheckedOnce;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncBatchHook;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.domain.OperationResult;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Aplica un lote de la outbox: valida, aplica la idempotencia por opId y entrega cada operación a
 * su manejador. No tiene reglas de negocio propias (AGENTS.md §4).
 */
@Service
public class SyncPushOrchestrator {

  static final int MAX_OPERATIONS = 100;
  static final Duration MAX_CLOCK_AHEAD = Duration.ofDays(1);
  // Esperas ante el conflicto de concurrencia optimista de DSQL (SQLSTATE 40001): AGENTS.md §7.
  static final long[] RETRY_WAIT_MILLIS = {50, 100, 200};

  private static final Logger log = LoggerFactory.getLogger(SyncPushOrchestrator.class);

  private final Map<String, SyncOperationHandler> handlers = new HashMap<>();

  private final AppliedOperationStore store;

  private final TransactionTemplate transaction;

  public SyncPushOrchestrator(
      List<SyncOperationHandler> handlerList,
      AppliedOperationStore store,
      TransactionTemplate transaction) {
    handlerList.forEach(h -> h.entities().forEach(e -> handlers.put(e, h)));
    this.store = store;
    this.transaction = transaction;
  }

  public List<OperationResult> execute(UUID ownerId, List<SyncOperation> operations) {
    return execute(ownerId, operations, SyncBatchHook.NONE);
  }

  public List<OperationResult> execute(
      UUID ownerId, List<SyncOperation> operations, SyncBatchHook hook) {
    if (operations == null || operations.isEmpty() || operations.size() > MAX_OPERATIONS) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "A batch needs 1 to " + MAX_OPERATIONS + " operations");
    }
    if (operations.stream().anyMatch(op -> op == null || op.opId() == null)) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "Every operation needs an opId");
    }
    // El contrato dice que el payload es un objeto; cualquier otra forma es una petición mal
    // armada.
    if (operations.stream()
        .anyMatch(
            op -> op.payload() != null && !op.payload().isNull() && !op.payload().isObject())) {
      throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "payload must be an object");
    }
    return withRetry(() -> applyBatch(ownerId, operations, hook));
  }

  private List<OperationResult> applyBatch(
      UUID ownerId, List<SyncOperation> batch, SyncBatchHook hook) {
    try {
      return transaction.execute(status -> applyAll(ownerId, batch, hook));
    } catch (DataIntegrityViolationException ex) {
      // Una operación rompió una restricción y tumbó el lote. Se aplican una a una para aislarla.
      log.warn("Batch rolled back by a constraint, applying one by one: {}", ex.getMessage());
      List<OperationResult> results = new ArrayList<>();
      for (SyncOperation op : batch) {
        results.addAll(applySingle(ownerId, op, hook));
      }
      return results;
    }
  }

  private List<OperationResult> applySingle(UUID ownerId, SyncOperation op, SyncBatchHook hook) {
    try {
      return transaction.execute(status -> applyAll(ownerId, List.of(op), hook));
    } catch (DataIntegrityViolationException ex) {
      String errorId = ErrorId.next();
      log.warn(
          "errorId={} op={} rejected by a constraint: {}", errorId, op.opId(), ex.getMessage());
      OperationResult rejected =
          OperationResult.rejected(op.opId(), ErrorCode.SYNC_OPERATION_REJECTED, errorId);
      transaction.executeWithoutResult(status -> store.saveAll(ownerId, List.of(rejected)));
      return List.of(rejected);
    }
  }

  private List<OperationResult> applyAll(
      UUID ownerId, List<SyncOperation> incoming, SyncBatchHook hook) {
    List<SyncOperation> batch = hook.before(incoming);
    Map<UUID, OperationResult> known =
        new HashMap<>(store.find(ownerId, batch.stream().map(SyncOperation::opId).toList()));
    List<OperationResult> results = new ArrayList<>();
    List<OperationResult> fresh = new ArrayList<>();
    for (SyncOperation op : batch) {
      OperationResult result = known.get(op.opId());
      if (result == null) {
        result = applyOne(ownerId, op);
        known.put(op.opId(), result);
        fresh.add(result);
      }
      results.add(result);
    }
    store.saveAll(ownerId, fresh);
    hook.after();
    return results;
  }

  private OperationResult applyOne(UUID ownerId, SyncOperation op) {
    try {
      validate(op);
      handlers.get(op.entity()).apply(ownerId, op);
      if (op.action() == SyncAction.DELETE) {
        CheckedOnce.forget();
      }
      return OperationResult.applied(op.opId());
    } catch (MatiasException ex) {
      String errorId = ErrorId.next();
      log.warn(
          "errorId={} op={} code={} message={}", errorId, op.opId(), ex.code(), ex.getMessage());
      return OperationResult.rejected(op.opId(), ex.code(), errorId);
    }
  }

  private void validate(SyncOperation op) {
    if (op.entityId() == null || op.action() == null || op.clientUpdatedAt() == null) {
      throw new RuleViolationException(
          ErrorCode.SYNC_OPERATION_REJECTED, "Operation is incomplete");
    }
    if (!handlers.containsKey(op.entity())) {
      throw new RuleViolationException(
          ErrorCode.SYNC_OPERATION_REJECTED, "Unknown entity " + op.entity());
    }
    // Sin este tope, un reloj adelantado ganaría todos los conflictos para siempre.
    if (op.clientUpdatedAt().isAfter(Instant.now().plus(MAX_CLOCK_AHEAD))) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "clientUpdatedAt is too far in the future");
    }
  }

  private <T> T withRetry(java.util.function.Supplier<T> action) {
    for (int attempt = 0; ; attempt++) {
      try {
        return action.get();
      } catch (ConcurrencyFailureException ex) {
        if (attempt >= RETRY_WAIT_MILLIS.length) {
          throw new RuleViolationException(ErrorCode.SYNC_RETRY_LATER, "OCC conflict persisted");
        }
        pause(RETRY_WAIT_MILLIS[attempt]);
      }
    }
  }

  private static void pause(long millis) {
    try {
      Thread.sleep(millis);
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw new RuleViolationException(ErrorCode.SYNC_RETRY_LATER, "Interrupted while retrying");
    }
  }
}
