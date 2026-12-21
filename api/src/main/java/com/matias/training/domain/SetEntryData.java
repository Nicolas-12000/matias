// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Serie registrada (AGENTS.md §5): exactamente una de reps o duración. {@code side} solo en
 * ejercicios unilaterales (LEFT o RIGHT).
 */
public record SetEntryData(
    UUID sessionId,
    UUID exerciseId,
    int setNumber,
    String side,
    BigDecimal weight,
    String unit,
    Integer reps,
    Integer durationSeconds,
    Instant performedAt,
    Boolean isWarmup) {

  /**
   * Aproximación marcada ✓: se guarda aparte de las series de trabajo. Ausente = serie de trabajo.
   */
  public boolean warmup() {
    return Boolean.TRUE.equals(isWarmup);
  }

  private static final BigDecimal KG_PER_LB = new BigDecimal("0.45359237");

  /** Unidad en que se registró; sin dato se asume kg, la estándar de la app. */
  public String effectiveUnit() {
    return unit == null ? "KG" : unit;
  }

  /** Peso derivado en kg, solo para estadísticas; el original nunca se reescribe. */
  public BigDecimal weightKg() {
    return "LB".equals(effectiveUnit()) ? weight.multiply(KG_PER_LB) : weight;
  }

  private static final BigDecimal MAX_WEIGHT = new BigDecimal("1000");
  private static final int MAX_SECONDS = 36_000;

  public void validate() {
    if (sessionId == null || exerciseId == null || performedAt == null) {
      throw reject("sessionId, exerciseId and performedAt are required");
    }
    if (setNumber < 1 || setNumber > 100) {
      throw reject("setNumber must be between 1 and 100");
    }
    if (side != null && !side.equals("LEFT") && !side.equals("RIGHT")) {
      throw reject("side must be LEFT or RIGHT");
    }
    if (!"KG".equals(effectiveUnit()) && !"LB".equals(effectiveUnit())) {
      throw reject("unit must be KG or LB");
    }
    if (weight == null || weight.signum() < 0 || weight.compareTo(MAX_WEIGHT) > 0) {
      throw reject("weight must be between 0 and 1000");
    }
    if ((reps == null) == (durationSeconds == null)) {
      throw reject("Exactly one of reps or durationSeconds is required");
    }
    if (reps != null && (reps < 0 || reps > 100)) {
      throw reject("reps must be between 0 and 100");
    }
    if (durationSeconds != null && (durationSeconds < 0 || durationSeconds > MAX_SECONDS)) {
      throw reject("durationSeconds is out of range");
    }
  }

  private static RuleViolationException reject(String message) {
    return new RuleViolationException(ErrorCode.VALIDATION_FAILED, message);
  }
}
