// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.catalog.api.ExerciseLookup;
import com.matias.catalog.api.Muscle;
import com.matias.identity.api.AccountNames;
import com.matias.routines.domain.PlannedSets;
import com.matias.routines.domain.RoutineCursor;
import com.matias.routines.domain.RoutinePage;
import com.matias.routines.domain.RoutineSummary;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ListPublicRoutines {

  static final int DEFAULT_LIMIT = 50;
  static final int MAX_LIMIT = 200;
  static final int MAX_SEARCH = 100;

  private final RoutineRepository repository;

  private final ExerciseLookup exercises;

  private final AccountNames names;

  ListPublicRoutines(RoutineRepository repository, ExerciseLookup exercises, AccountNames names) {
    this.names = names;
    this.repository = repository;
    this.exercises = exercises;
  }

  @Transactional(readOnly = true)
  public RoutinePage execute(UUID caller, String search, String cursor, Integer limit) {
    int size = limit == null ? DEFAULT_LIMIT : limit;
    if (size < 1 || size > MAX_LIMIT) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "limit must be between 1 and " + MAX_LIMIT);
    }
    String text = search == null ? "" : search.strip();
    if (text.length() > MAX_SEARCH) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "q must have at most " + MAX_SEARCH + " characters");
    }
    RoutineCursor after = cursor == null ? null : RoutineCursor.decode(cursor);
    // Se pide uno de más para saber si hay otra página sin hacer un count.
    List<RoutineSummary> rows = repository.findPublicPage(text, after, size + 1);
    if (rows.size() <= size) {
      return new RoutinePage(describe(caller, rows), null);
    }
    List<RoutineSummary> items = rows.subList(0, size);
    RoutineSummary last = items.get(size - 1);
    return new RoutinePage(
        describe(caller, items), new RoutineCursor(last.updatedAt(), last.id()).encode());
  }

  /** Tres consultas para toda la página, no una por rutina. */
  private List<RoutinePage.Item> describe(UUID caller, List<RoutineSummary> rows) {
    if (rows.isEmpty()) {
      return List.of();
    }
    List<PlannedSets> all =
        repository.plannedSetsOf(rows.stream().map(RoutineSummary::id).toList());
    Map<UUID, Set<Muscle>> muscles =
        exercises.primaryMusclesOf(
            all.stream()
                .map(PlannedSets::exerciseId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
    var authors = names.of(rows.stream().map(RoutineSummary::ownerId).toList());
    var byRoutine = all.stream().collect(Collectors.groupingBy(PlannedSets::routineId));
    return rows.stream()
        .map(r ->
            item(
                r,
                authors.get(r.ownerId()),
                r.ownerId().equals(caller),
                byRoutine.getOrDefault(r.id(), List.of()),
                muscles))
        .toList();
  }

  private static RoutinePage.Item item(
      RoutineSummary routine,
      String author,
      boolean mine,
      List<PlannedSets> planned,
      Map<UUID, Set<Muscle>> muscles) {
    var days =
        planned.stream()
            .map(p -> new RoutinePage.Day(p.dayOfWeek(), p.dayTitle()))
            .distinct()
            .toList();
    var exercises = planned.stream().filter(p -> p.exerciseId() != null).toList();
    Map<Muscle, Integer> setsByMuscle = new EnumMap<>(Muscle.class);
    for (var p : exercises) {
      for (var muscle : muscles.getOrDefault(p.exerciseId(), Set.of())) {
        setsByMuscle.merge(muscle, p.sets(), Integer::sum);
      }
    }
    var ranked =
        setsByMuscle.entrySet().stream()
            .sorted(Map.Entry.<Muscle, Integer>comparingByValue().reversed())
            .map(Map.Entry::getKey)
            .toList();
    int sets = exercises.stream().mapToInt(PlannedSets::sets).sum();
    return new RoutinePage.Item(
        routine.id(), routine.name(), author, mine, days, exercises.size(), sets, ranked);
  }
}
