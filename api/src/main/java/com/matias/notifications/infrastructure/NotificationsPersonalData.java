// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** Al borrar la cuenta se van también la hora del aviso y los navegadores suscritos. */
@Component
class NotificationsPersonalData implements PersonalDataPort {

  private static final String DELETE_PREFERENCES =
      "DELETE FROM notifications_preferences WHERE owner_id = :owner";
  private static final String DELETE_SUBSCRIPTIONS =
      "DELETE FROM notifications_subscriptions WHERE owner_id = :owner";

  private final JdbcClient jdbc;

  NotificationsPersonalData(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** shortcut: el contrato del export no incluye los avisos; agregarlos cuando tengan pantalla. */
  @Override
  public List<PersonalRow> exportFor(UUID ownerId) {
    return List.of();
  }

  @Override
  public void deleteFor(UUID ownerId) {
    jdbc.sql(DELETE_PREFERENCES).param("owner", ownerId).update();
    jdbc.sql(DELETE_SUBSCRIPTIONS).param("owner", ownerId).update();
  }
}
