// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.routines.api.Visibility;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record RoutineDetail(UUID id, String name, Visibility visibility, List<RoutineDay> days) {

  public Set<UUID> exerciseIds() {
    return days.stream()
        .flatMap(d -> d.exercises().stream())
        .map(RoutineExercise::exerciseId)
        .collect(Collectors.toSet());
  }

  /** Cambia los ids de ejercicio según el mapa; los que no están en el mapa se conservan. */
  public RoutineDetail remapExercises(Map<UUID, UUID> mapping) {
    List<RoutineDay> remapped =
        days.stream()
            .map(d ->
                new RoutineDay(
                    d.dayOfWeek(),
                    d.kind(),
                    d.title(),
                    d.exercises().stream()
                        .map(e ->
                            new RoutineExercise(
                                mapping.getOrDefault(e.exerciseId(), e.exerciseId()),
                                e.position(),
                                e.plan(),
                                e.warmupEnabled(),
                                e.warmupSets(),
                                e.note(),
                                e.restSeconds()))
                        .toList()))
            .toList();
    return new RoutineDetail(id, name, visibility, remapped);
  }
}
