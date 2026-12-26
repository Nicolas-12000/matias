// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.api;

import com.matias.shared.account.Batches;
import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * Puerto de datos personales para los módulos con tablas sincronizables: exporta lo que ya sabe
 * leer su {@link SyncChangeSource} y borra con las sentencias que el módulo declare (constantes,
 * con el parámetro {@code :owner}).
 */
public abstract class SyncBackedPersonalData implements PersonalDataPort {

  private static final int PAGE = 500;

  private final SyncChangeSource source;

  private final JdbcClient jdbc;

  private final List<String> deletes;

  protected SyncBackedPersonalData(SyncChangeSource source, JdbcClient jdbc, List<String> deletes) {
    this.source = source;
    this.jdbc = jdbc;
    this.deletes = deletes;
  }

  @Override
  public List<PersonalRow> exportFor(UUID ownerId) {
    List<PersonalRow> rows = new ArrayList<>();
    SyncChange last = null;
    List<SyncChange> page;
    do {
      page =
          last == null
              ? source.changesSince(ownerId, java.time.Instant.EPOCH, new UUID(0, 0), PAGE)
              : source.changesSince(ownerId, last.updatedAt(), last.id(), PAGE);
      for (SyncChange change : page) {
        if (!change.deleted() && !"globalExercise".equals(change.entity())) {
          rows.add(
              new PersonalRow(
                  change.entity(), change.id(), change.updatedAt(), false, change.data()));
        }
      }
      last = page.isEmpty() ? last : page.getLast();
    } while (page.size() == PAGE);
    return rows;
  }

  @Override
  public void deleteFor(UUID ownerId) {
    for (String sql : deletes) {
      Batches.delete(jdbc.sql(sql).param("owner", ownerId));
    }
  }
}
