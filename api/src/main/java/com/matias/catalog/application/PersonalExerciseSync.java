// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.application;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.Muscle;
import com.matias.catalog.api.MuscleRole;
import com.matias.catalog.domain.ExerciseDraft;
import com.matias.catalog.domain.ExerciseMuscle;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncOperation;
import com.matias.sync.api.SyncOperationHandler;
import com.matias.sync.api.SyncPayloads;
import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Entidad de sync "personalExercise": ejercicios que solo ve y usa su dueño. */
@Service
class PersonalExerciseSync implements SyncOperationHandler {

  record MuscleItem(Muscle muscle, MuscleRole role) {}

  record Payload(
      String name,
      EquipmentType equipmentType,
      Measure measure,
      LoadDirection loadDirection,
      Laterality laterality,
      BigDecimal bodyweightFactor,
      BigDecimal defaultIncrement,
      List<MuscleItem> muscles) {}

  private final ExerciseRepository repository;

  private final SyncPayloads payloads;

  PersonalExerciseSync(ExerciseRepository repository, SyncPayloads payloads) {
    this.repository = repository;
    this.payloads = payloads;
  }

  @Override
  public Set<String> entities() {
    return Set.of("personalExercise");
  }

  @Override
  public void apply(UUID owner, SyncOperation op) {
    if (op.action() == SyncAction.DELETE) {
      repository.deletePersonal(owner, op.entityId(), op.clientUpdatedAt());
      return;
    }
    Payload p = payloads.read(op, Payload.class);
    List<ExerciseMuscle> muscles =
        p.muscles() == null
            ? List.of()
            : p.muscles().stream()
                .map(m -> m == null ? null : new ExerciseMuscle(m.muscle(), m.role()))
                .toList();
    ExerciseDraft draft =
        new ExerciseDraft(
            p.name(),
            p.equipmentType(),
            p.measure(),
            p.loadDirection(),
            p.laterality(),
            p.bodyweightFactor(),
            p.defaultIncrement(),
            muscles);
    draft.validate();
    repository.upsertPersonal(owner, op.entityId(), op.clientUpdatedAt(), draft);
  }
}
