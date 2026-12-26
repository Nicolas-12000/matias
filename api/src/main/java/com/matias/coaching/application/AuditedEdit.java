// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachChange;
import com.matias.routines.api.RoutineRows;
import com.matias.sync.api.SyncAction;
import com.matias.sync.api.SyncBatchHook;
import com.matias.sync.api.SyncChange;
import com.matias.sync.api.SyncOperation;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import tools.jackson.databind.node.ObjectNode;

/**
 * Rodea un lote del entrenador dentro de su transacción: revisa el permiso, conserva la visibilidad
 * que eligió el entrenado y deja escrito cómo estaba cada fila antes y después.
 */
class AuditedEdit implements SyncBatchHook {

  private record Row(String entity, UUID id) {}

  private final UUID coachId;
  private final UUID athleteId;
  private final CoachAccess access;
  private final RoutineRows rows;
  private final CoachChanges changes;
  private Set<Row> touched = Set.of();
  private Map<Row, Map<String, Object>> before = Map.of();

  AuditedEdit(
      UUID coachId, UUID athleteId, CoachAccess access, RoutineRows rows, CoachChanges changes) {
    this.coachId = coachId;
    this.athleteId = athleteId;
    this.access = access;
    this.rows = rows;
    this.changes = changes;
  }

  @Override
  public List<SyncOperation> before(List<SyncOperation> batch) {
    access.require(coachId, athleteId);
    touched =
        batch.stream()
            .filter(op -> op.entityId() != null)
            .map(op -> new Row(op.entity(), op.entityId()))
            .collect(Collectors.toSet());
    before = read();
    return batch.stream().map(this::keepVisibility).toList();
  }

  @Override
  public void after() {
    Map<Row, Map<String, Object>> after = read();
    Instant now = Instant.now();
    List<CoachChange> made = new ArrayList<>();
    for (Row row : touched) {
      // Sin diferencia no hay nada que contar: operación repetida, rechazada o más vieja.
      if (!Objects.equals(before.get(row), after.get(row))) {
        made.add(
            new CoachChange(
                UUID.randomUUID(),
                coachId,
                row.entity(),
                row.id(),
                before.get(row),
                after.get(row),
                now));
      }
    }
    changes.saveAll(athleteId, made);
  }

  private Map<Row, Map<String, Object>> read() {
    Map<Row, Map<String, Object>> found = new HashMap<>();
    for (SyncChange row : rows.live(athleteId, touched.stream().map(Row::id).toList())) {
      found.put(new Row(row.entity(), row.id()), row.data());
    }
    return found;
  }

  /** Publicar una rutina es decisión de su dueño: lo que cree un entrenador nace privado. */
  private SyncOperation keepVisibility(SyncOperation op) {
    if (!"routine".equals(op.entity())
        || op.action() != SyncAction.UPSERT
        || !(op.payload() instanceof ObjectNode payload)) {
      return op;
    }
    Map<String, Object> current = before.get(new Row(op.entity(), op.entityId()));
    ObjectNode kept = payload.deepCopy();
    kept.put("visibility", current == null ? "PRIVATE" : (String) current.get("visibility"));
    return new SyncOperation(
        op.opId(), op.entity(), op.action(), op.entityId(), op.clientUpdatedAt(), kept);
  }
}
