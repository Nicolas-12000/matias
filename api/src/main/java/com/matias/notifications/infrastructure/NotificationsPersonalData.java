// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import com.matias.sync.api.SyncChangeRows;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** La hora del aviso y los navegadores suscritos: salen en la descarga y se van con la cuenta. */
@Component
class NotificationsPersonalData implements PersonalDataPort {

  private static final String PREFERENCES =
      """
      SELECT 'notificationPreferences' AS entity, owner_id AS id, updated_at, false AS deleted,
             jsonb_build_object('localTime', to_char(local_time, 'HH24:MI'), 'timeZone', time_zone, 'enabled', enabled) AS data
      FROM notifications_preferences WHERE owner_id = :owner
      """;
  // Sin la dirección ni las llaves del navegador: con ellas cualquiera que lea el archivo podría
  // enviarle avisos.
  private static final String SUBSCRIPTIONS =
      """
      SELECT 'notificationSubscription' AS entity, id, created_at AS updated_at, false AS deleted,
             jsonb_build_object('createdAt', created_at) AS data
      FROM notifications_subscriptions WHERE owner_id = :owner
      ORDER BY created_at, id
      """;
  private static final String DELETE_PREFERENCES =
      "DELETE FROM notifications_preferences WHERE owner_id = :owner";
  private static final String DELETE_SUBSCRIPTIONS =
      "DELETE FROM notifications_subscriptions WHERE owner_id = :owner";

  private final JdbcClient jdbc;

  NotificationsPersonalData(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<PersonalRow> exportFor(UUID ownerId) {
    return Stream.of(PREFERENCES, SUBSCRIPTIONS)
        .flatMap(sql ->
            jdbc.sql(sql).param("owner", ownerId).query(SyncChangeRows.MAPPER).list().stream())
        .map(r -> new PersonalRow(r.entity(), r.id(), r.updatedAt(), r.deleted(), r.data()))
        .toList();
  }

  @Override
  public void deleteFor(UUID ownerId) {
    jdbc.sql(DELETE_PREFERENCES).param("owner", ownerId).update();
    jdbc.sql(DELETE_SUBSCRIPTIONS).param("owner", ownerId).update();
  }
}
