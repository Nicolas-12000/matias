// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.application.AppliedOperationStore;
import com.matias.sync.application.SyncPushOrchestrator;
import com.matias.sync.domain.OperationResult;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

class SyncPushOrchestratorTest {

  private final UUID owner = UUID.randomUUID();
  private final List<UUID> applied = new ArrayList<>();
  private final Map<UUID, OperationResult> saved = new HashMap<>();
  private Consumer<SyncOperation> behavior;
  private SyncPushOrchestrator orchestrator;

  @BeforeEach
  void setUp() {
    behavior = op -> {};
    SyncOperationHandler handler =
        new SyncOperationHandler() {
          public Set<String> entities() {
            return Set.of("fake");
          }

          public void apply(UUID ownerId, SyncOperation op) {
            behavior.accept(op);
            applied.add(op.opId());
          }
        };
    AppliedOperationStore store =
        new AppliedOperationStore() {
          public Map<UUID, OperationResult> find(UUID ownerId, Collection<UUID> opIds) {
            Map<UUID, OperationResult> found = new HashMap<>();
            opIds.stream().filter(saved::containsKey).forEach(id -> found.put(id, saved.get(id)));
            return found;
          }

          public void saveAll(UUID ownerId, List<OperationResult> results) {
            results.forEach(r -> saved.put(r.opId(), r));
          }
        };
    PlatformTransactionManager noop =
        new PlatformTransactionManager() {
          public TransactionStatus getTransaction(TransactionDefinition d) {
            return new SimpleTransactionStatus();
          }

          public void commit(TransactionStatus s) {}

          public void rollback(TransactionStatus s) {}
        };
    orchestrator = new SyncPushOrchestrator(List.of(handler), store, new TransactionTemplate(noop));
  }

  private static SyncOperation op(String entity, Instant clientAt) {
    return new SyncOperation(
        UUID.randomUUID(), entity, SyncAction.UPSERT, UUID.randomUUID(), clientAt, null);
  }

  private static SyncOperation op() {
    return op("fake", Instant.now());
  }

  @Test
  void rejectsEmptyAndOversizedBatches() {
    assertThatThrownBy(() -> orchestrator.execute(owner, List.of()))
        .isInstanceOf(RuleViolationException.class);
    List<SyncOperation> tooMany = new ArrayList<>();
    for (int i = 0; i < 101; i++) tooMany.add(op());
    assertThatThrownBy(() -> orchestrator.execute(owner, tooMany))
        .isInstanceOf(RuleViolationException.class);
  }

  @Test
  void aKnownOpIdReturnsTheStoredResultWithoutApplyingAgain() {
    SyncOperation first = op();
    orchestrator.execute(owner, List.of(first));
    List<OperationResult> again = orchestrator.execute(owner, List.of(first));
    assertThat(again.get(0).applied()).isTrue();
    assertThat(applied).containsExactly(first.opId());
  }

  @Test
  void aRejectedOperationDoesNotStopTheOthers() {
    SyncOperation bad = op();
    SyncOperation good = op();
    behavior =
        o -> {
          if (o.opId().equals(bad.opId())) {
            throw new RuleViolationException(ErrorCode.VALIDATION_FAILED, "bad");
          }
        };
    List<OperationResult> results = orchestrator.execute(owner, List.of(bad, good));
    assertThat(results.get(0).applied()).isFalse();
    assertThat(results.get(0).code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    assertThat(results.get(0).errorId()).startsWith("MAT-");
    assertThat(results.get(1).applied()).isTrue();
    // El rechazo también se guarda: reenviarlo devuelve el mismo errorId.
    assertThat(orchestrator.execute(owner, List.of(bad)).get(0).errorId())
        .isEqualTo(results.get(0).errorId());
  }

  @Test
  void unknownEntityAndFarFutureClocksAreRejected() {
    List<OperationResult> results =
        orchestrator.execute(
            owner,
            List.of(op("nope", Instant.now()), op("fake", Instant.now().plus(3, ChronoUnit.DAYS))));
    assertThat(results.get(0).code()).isEqualTo(ErrorCode.SYNC_OPERATION_REJECTED);
    assertThat(results.get(1).code()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    assertThat(applied).isEmpty();
  }

  @Test
  void retriesConcurrencyConflictsThreeTimesThenAsksToRetryLater() {
    int[] calls = {0};
    behavior =
        o -> {
          if (calls[0]++ < 3) throw new ConcurrencyFailureException("40001");
        };
    assertThat(orchestrator.execute(owner, List.of(op())).get(0).applied()).isTrue();
    assertThat(calls[0]).isEqualTo(4);

    behavior =
        o -> {
          throw new ConcurrencyFailureException("40001");
        };
    assertThatThrownBy(() -> orchestrator.execute(owner, List.of(op())))
        .isInstanceOfSatisfying(
            RuleViolationException.class,
            e -> assertThat(e.code()).isEqualTo(ErrorCode.SYNC_RETRY_LATER));
  }
}
