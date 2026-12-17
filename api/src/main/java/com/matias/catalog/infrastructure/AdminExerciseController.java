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
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.shared.idempotency.IdempotencyGate;
import com.matias.shared.idempotency.StoredResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.json.JsonMapper;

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
      @DecimalMin("0.01") BigDecimal defaultIncrement,
      @NotEmpty List<@Valid MuscleBody> muscles) {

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
      @DecimalMin("0.01") BigDecimal defaultIncrement,
      List<@Valid MuscleBody> muscles) {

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

  private final IdempotencyGate idempotency;

  private final JsonMapper json;

  AdminExerciseController(
      AdminCatalog catalog,
      CurrentUserProvider currentUser,
      IdempotencyGate idempotency,
      JsonMapper json) {
    this.catalog = catalog;
    this.currentUser = currentUser;
    this.idempotency = idempotency;
    this.json = json;
  }

  @PostMapping
  ResponseEntity<String> create(
      @RequestHeader(name = "Idempotency-Key", required = false) String key,
      @Valid @RequestBody CreateExerciseRequest request) {
    String idempotencyKey = requireUuid(key);
    StoredResponse stored =
        idempotency.run(
            currentUser.current().id(),
            idempotencyKey,
            hash(request),
            () -> {
              Exercise created = catalog.create(request.toDraft());
              return new StoredResponse(
                  201, json.writeValueAsString(ExerciseResponse.from(created)));
            });
    return ResponseEntity.status(stored.status())
        .contentType(MediaType.APPLICATION_JSON)
        .body(stored.body());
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

  private static String requireUuid(String key) {
    try {
      return UUID.fromString(key).toString();
    } catch (IllegalArgumentException | NullPointerException ex) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "Idempotency-Key header must be a UUID");
    }
  }

  private String hash(Object request) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(json.writeValueAsString(request).getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
  }
}
