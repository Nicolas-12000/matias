// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.training.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Perfil de equipo de un gimnasio (AGENTS.md §5 y §6). Los discos, el estante y los lastres viajan
 * como listas en el payload y se guardan como filas hijas. {@code bars} null = una versión de la
 * app que no las conoce: se conservan las guardadas.
 */
public record EquipmentProfileData(
    UUID gymId,
    String equipmentType,
    String unit,
    BigDecimal barWeight,
    List<BigDecimal> bars,
    List<BigDecimal> plates,
    List<BigDecimal> rack,
    List<BigDecimal> addedLoads) {

  private static final Set<String> TYPES =
      Set.of("BARBELL", "DUMBBELL", "MACHINE", "CABLE", "BODYWEIGHT");
  private static final BigDecimal MIN_PLATE = new BigDecimal("0.25");
  private static final BigDecimal MAX_PLATE = new BigDecimal("100");
  private static final BigDecimal MAX_BAR = new BigDecimal("50");
  private static final BigDecimal MAX_LOAD = new BigDecimal("1000");
  private static final int MAX_VALUES = 40;

  public List<BigDecimal> barsOrEmpty() {
    return bars == null ? List.of() : bars;
  }

  public List<BigDecimal> platesOrEmpty() {
    return plates == null ? List.of() : plates;
  }

  public List<BigDecimal> rackOrEmpty() {
    return rack == null ? List.of() : rack;
  }

  public List<BigDecimal> addedLoadsOrEmpty() {
    return addedLoads == null ? List.of() : addedLoads;
  }

  public void validate() {
    if (gymId == null || equipmentType == null || !TYPES.contains(equipmentType)) {
      throw reject("gymId and a known equipmentType are required");
    }
    boolean machine = equipmentType.equals("MACHINE") || equipmentType.equals("CABLE");
    boolean unitOk =
        machine
            ? List.of("KG", "LB", "MACHINE_UNITS").contains(unit)
            : "KG".equals(unit) || "LB".equals(unit);
    if (!unitOk) {
      throw reject("unit is not valid for " + equipmentType);
    }
    boolean barbell = equipmentType.equals("BARBELL");
    if (barbell != (barWeight != null)) {
      throw reject("barWeight is required for BARBELL and only for BARBELL");
    }
    if (barbell && (barWeight.signum() < 0 || barWeight.compareTo(MAX_BAR) > 0)) {
      throw reject("barWeight must be between 0 and 50");
    }
    requireOnly(barbell, barsOrEmpty(), "bars");
    requireOnly(barbell, platesOrEmpty(), "plates");
    requireOnly(equipmentType.equals("DUMBBELL"), rackOrEmpty(), "rack");
    requireOnly(equipmentType.equals("BODYWEIGHT"), addedLoadsOrEmpty(), "addedLoads");
    checkValues(barsOrEmpty(), BigDecimal.ZERO, MAX_BAR, "bar");
    checkValues(platesOrEmpty(), MIN_PLATE, MAX_PLATE, "plate");
    checkValues(rackOrEmpty(), new BigDecimal("0.01"), MAX_LOAD, "rack weight");
    checkValues(addedLoadsOrEmpty(), new BigDecimal("0.01"), MAX_LOAD, "added load");
  }

  private static void requireOnly(boolean allowed, List<BigDecimal> values, String name) {
    if (!allowed && !values.isEmpty()) {
      throw reject(name + " does not apply to this equipment type");
    }
  }

  private static void checkValues(
      List<BigDecimal> values, BigDecimal min, BigDecimal max, String name) {
    if (values.size() > MAX_VALUES) {
      throw reject("too many values for " + name);
    }
    Set<BigDecimal> seen = new HashSet<>();
    for (BigDecimal value : values) {
      if (value == null || value.compareTo(min) < 0 || value.compareTo(max) > 0) {
        throw reject(name + " must be between " + min + " and " + max);
      }
      if (value.stripTrailingZeros().scale() > 2) {
        throw reject(name + " allows at most two decimals");
      }
      if (!seen.add(value.stripTrailingZeros())) {
        throw reject("duplicate " + name);
      }
    }
  }

  private static RuleViolationException reject(String message) {
    return new RuleViolationException(ErrorCode.VALIDATION_FAILED, message);
  }
}
