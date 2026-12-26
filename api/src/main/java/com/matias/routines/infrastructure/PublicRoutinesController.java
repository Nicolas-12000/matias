// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.infrastructure;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.matias.catalog.api.ExerciseLookup;
import com.matias.catalog.api.Measure;
import com.matias.catalog.api.Muscle;
import com.matias.identity.api.CurrentUserProvider;
import com.matias.routines.api.DayKind;
import com.matias.routines.api.SetScheme;
import com.matias.routines.api.Visibility;
import com.matias.routines.application.CopyPublicRoutine;
import com.matias.routines.application.GetPublicRoutine;
import com.matias.routines.application.ListPublicRoutines;
import com.matias.routines.domain.RoutineDetail;
import com.matias.routines.domain.RoutinePage;
import com.matias.shared.idempotency.IdempotentResponses;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/routines")
class PublicRoutinesController {

  record SummaryBody(
      UUID id,
      String name,
      String author,
      boolean mine,
      int workoutDays,
      List<RoutinePage.Day> days,
      int exercises,
      int sets,
      List<Muscle> muscles) {}

  record PageBody(List<SummaryBody> items, String nextCursor) {
    static PageBody from(RoutinePage page) {
      return new PageBody(
          page.items().stream()
              .map(s ->
                  new SummaryBody(
                      s.id(),
                      s.name(),
                      s.author(),
                      s.mine(),
                      s.days().size(),
                      s.days(),
                      s.exercises(),
                      s.sets(),
                      s.muscles()))
              .toList(),
          page.nextCursor());
    }
  }

  @JsonInclude(JsonInclude.Include.NON_NULL)
  record ExerciseBody(
      UUID exerciseId,
      String name,
      Measure measure,
      int position,
      int sets,
      int repMin,
      int repMax,
      SetScheme setScheme,
      int backoffPercent,
      boolean warmupEnabled,
      Integer warmupSets,
      String note,
      Integer restSeconds) {}

  record DayBody(int dayOfWeek, DayKind kind, String title, List<ExerciseBody> exercises) {}

  /** Un ejercicio que ya no existe no rompe el plan: sale sin nombre. */
  private static final ExerciseLookup.Label UNKNOWN = new ExerciseLookup.Label(null, null);

  record DetailBody(UUID id, String name, Visibility visibility, List<DayBody> days) {
    static DetailBody from(RoutineDetail r, Map<UUID, ExerciseLookup.Label> labels) {
      return new DetailBody(
          r.id(),
          r.name(),
          r.visibility(),
          r.days().stream()
              .map(d ->
                  new DayBody(
                      d.dayOfWeek(),
                      d.kind(),
                      d.title(),
                      d.exercises().stream()
                          .map(e ->
                              new ExerciseBody(
                                  e.exerciseId(),
                                  labels.getOrDefault(e.exerciseId(), UNKNOWN).name(),
                                  labels.getOrDefault(e.exerciseId(), UNKNOWN).measure(),
                                  e.position(),
                                  e.plan().sets(),
                                  e.plan().repMin(),
                                  e.plan().repMax(),
                                  e.plan().setScheme(),
                                  e.plan().backoffPercent(),
                                  e.warmupEnabled(),
                                  e.warmupSets(),
                                  e.note(),
                                  e.restSeconds()))
                          .toList()))
              .toList());
    }
  }

  private final ListPublicRoutines listPublic;

  private final GetPublicRoutine getPublic;

  private final CopyPublicRoutine copyPublic;

  private final CurrentUserProvider currentUser;

  private final IdempotentResponses idempotent;

  PublicRoutinesController(
      ListPublicRoutines listPublic,
      GetPublicRoutine getPublic,
      CopyPublicRoutine copyPublic,
      CurrentUserProvider currentUser,
      IdempotentResponses idempotent) {
    this.listPublic = listPublic;
    this.getPublic = getPublic;
    this.copyPublic = copyPublic;
    this.currentUser = currentUser;
    this.idempotent = idempotent;
  }

  @GetMapping("/public")
  PageBody list(
      @RequestParam(required = false) String q,
      @RequestParam(required = false) String cursor,
      @RequestParam(required = false) Integer limit) {
    return PageBody.from(listPublic.execute(currentUser.current().id(), q, cursor, limit));
  }

  @GetMapping("/public/{id}")
  DetailBody detail(@PathVariable UUID id) {
    var found = getPublic.execute(id);
    return DetailBody.from(found.routine(), found.labels());
  }

  @PostMapping("/{id}/copy")
  ResponseEntity<String> copy(
      @PathVariable UUID id,
      @RequestHeader(name = "Idempotency-Key", required = false) String key) {
    UUID owner = currentUser.current().id();
    // El cuerpo del request es la propia ruta: la misma llave sobre otra rutina es otro cuerpo.
    return idempotent.run(
        owner,
        key,
        id.toString(),
        201,
        () -> DetailBody.from(copyPublic.execute(owner, id), Map.of()));
  }
}
