// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.catalog.infrastructure;

import com.matias.catalog.api.EquipmentType;
import com.matias.catalog.api.ExerciseScope;
import com.matias.catalog.api.Laterality;
import com.matias.catalog.api.LoadDirection;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.Muscle;
import com.matias.catalog.api.MuscleRole;
import com.matias.catalog.application.AdminCatalog;
import com.matias.catalog.domain.Exercise;
import com.matias.catalog.domain.ExerciseDraft;
import com.matias.catalog.domain.ExerciseMuscle;
import com.matias.catalog.domain.ExercisePatch;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.shared.idempotency.IdempotentResponses;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/admin/catalog/exercises")
class AdminExerciseController {

  record MuscleBody(@NotNull Muscle muscle, @NotNull MuscleRole role) {}

  record CreateExerciseRequest(
      @NotBlank @Size(max = 200) String name,
      @NotNull EquipmentType equipmentType,
      @NotNull Measure measure,
      @NotNull LoadDirection loadDirection,
      @NotNull Laterality laterality,
      @DecimalMin("0.01") @DecimalMax("2.00") BigDecimal bodyweightFactor,
      @DecimalMin("0.01") @DecimalMax("1000") BigDecimal defaultIncrement,
      @NotEmpty List<@NotNull @Valid MuscleBody> muscles) {

    ExerciseDraft toDraft() {
      return new ExerciseDraft(
          name,
          equipmentType,
          measure,
          loadDirection,
          laterality,
          bodyweightFactor,
          defaultIncrement,
          toMuscles(muscles));
    }
  }

  record UpdateExerciseRequest(
      @Size(min = 1, max = 200) String name,
      EquipmentType equipmentType,
      Measure measure,
      LoadDirection loadDirection,
      Laterality laterality,
      @DecimalMin("0.01") @DecimalMax("2.00") BigDecimal bodyweightFactor,
      @DecimalMin("0.01") @DecimalMax("1000") BigDecimal defaultIncrement,
      List<@NotNull @Valid MuscleBody> muscles) {

    ExercisePatch toPatch() {
      return new ExercisePatch(
          name,
          equipmentType,
          measure,
          loadDirection,
          laterality,
          bodyweightFactor,
          defaultIncrement,
          muscles == null ? null : toMuscles(muscles));
    }
  }

  record ExerciseResponse(
      UUID id,
      ExerciseScope scope,
      String name,
      EquipmentType equipmentType,
      Measure measure,
      LoadDirection loadDirection,
      Laterality laterality,
      BigDecimal bodyweightFactor,
      BigDecimal defaultIncrement,
      boolean archived,
      List<MuscleBody> muscles) {

    static ExerciseResponse from(Exercise e) {
      ExerciseDraft d = e.data();
      return new ExerciseResponse(
          e.id(),
          e.scope(),
          d.name(),
          d.equipmentType(),
          d.measure(),
          d.loadDirection(),
          d.laterality(),
          d.bodyweightFactor(),
          d.defaultIncrement(),
          e.archived(),
          d.muscles().stream().map(m -> new MuscleBody(m.muscle(), m.role())).toList());
    }
  }

  private final AdminCatalog catalog;

  private final CurrentUserProvider currentUser;

  private final IdempotentResponses idempotent;

  AdminExerciseController(
      AdminCatalog catalog, CurrentUserProvider currentUser, IdempotentResponses idempotent) {
    this.catalog = catalog;
    this.currentUser = currentUser;
    this.idempotent = idempotent;
  }

  @PostMapping
  ResponseEntity<String> create(
      @RequestHeader(name = "Idempotency-Key", required = false) String key,
      @Valid @RequestBody CreateExerciseRequest request) {
    return idempotent.run(
        currentUser.current().id(),
        key,
        request,
        201,
        () -> ExerciseResponse.from(catalog.create(request.toDraft())));
  }

  @PatchMapping("/{id}")
  ExerciseResponse update(
      @PathVariable UUID id, @Valid @RequestBody UpdateExerciseRequest request) {
    return ExerciseResponse.from(catalog.update(id, request.toPatch()));
  }

  @PostMapping("/{id}/archive")
  ResponseEntity<Void> archive(@PathVariable UUID id) {
    catalog.archive(id);
    return ResponseEntity.noContent().build();
  }

  private static List<ExerciseMuscle> toMuscles(List<MuscleBody> muscles) {
    return muscles.stream().map(m -> new ExerciseMuscle(m.muscle(), m.role())).toList();
  }
}
