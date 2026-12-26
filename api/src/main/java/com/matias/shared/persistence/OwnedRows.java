// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.persistence;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Patrón de escritura de las filas sincronizables (AGENTS.md §5 y §7): gana el clientUpdatedAt más
 * reciente, nunca se toca la fila de otro dueño y borrar deja una marca (tombstone). El SQL de cada
 * entidad lo pone su repositorio como constante; aquí solo se ordena la secuencia.
 *
 * <p>Parámetros que todas las sentencias reciben: {@code :id}, {@code :owner}, {@code :clientAt} y
 * los campos de la entidad.
 */
@Component
public class OwnedRows {

  public enum Outcome {
    /** Se insertó o se actualizó la fila. */
    WRITTEN,
    /** Ya había algo más reciente: se ignora sin error. */
    STALE
  }

  private final JdbcClient jdbc;

  OwnedRows(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * @param update UPDATE por id y dueño con {@code client_updated_at <= :clientAt}
   * @param ownerOf SELECT owner_id por {@code :id}
   * @param insert INSERT de la fila nueva
   * @throws NotFoundException si el id ya existe y es de otro dueño (404, no 403)
   */
  public Outcome upsert(
      String update,
      String ownerOf,
      String insert,
      UUID owner,
      UUID id,
      Instant clientAt,
      Map<String, Object> fields) {
    Map<String, Object> params = new HashMap<>(fields);
    params.put("id", id);
    params.put("owner", owner);
    params.put("clientAt", Timestamp.from(clientAt));
    // Primero el dueño: casi todo lo que llega es nuevo, y así cuesta dos consultas y no tres.
    Optional<UUID> existing = jdbc.sql(ownerOf).param("id", id).query(UUID.class).optional();
    if (existing.isPresent()) {
      if (!existing.get().equals(owner)) {
        throw new NotFoundException(
            ErrorCode.RESOURCE_NOT_FOUND, "Row " + id + " belongs to someone else");
      }
      return jdbc.sql(update).params(params).update() > 0 ? Outcome.WRITTEN : Outcome.STALE;
    }
    jdbc.sql(insert).params(params).update();
    return Outcome.WRITTEN;
  }

  /** Tombstone: no hace nada si no existe, ya está borrado o es más viejo que lo guardado. */
  public void tombstone(String delete, UUID owner, UUID id, Instant clientAt) {
    jdbc.sql(delete)
        .param("id", id)
        .param("owner", owner)
        .param("clientAt", Timestamp.from(clientAt))
        .update();
  }
}
