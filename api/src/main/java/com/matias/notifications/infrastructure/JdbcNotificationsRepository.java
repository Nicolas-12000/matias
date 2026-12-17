// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.notifications.application.NotificationsRepository;
import com.matias.notifications.domain.NotificationPreferences;
import com.matias.notifications.domain.PushSubscription;
import java.sql.Time;
import java.time.ZoneId;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcNotificationsRepository implements NotificationsRepository {

  static final String SAVE_PREFERENCES =
      """
      INSERT INTO notifications_preferences (owner_id, local_time, time_zone, enabled)
      VALUES (:owner, :localTime, :zone, :enabled)
      ON CONFLICT (owner_id) DO UPDATE
      SET local_time = :localTime, time_zone = :zone, enabled = :enabled, updated_at = now()
      """;

  // Mismo navegador (endpoint) = misma fila: registrar dos veces no duplica.
  static final String SAVE_SUBSCRIPTION =
      """
      INSERT INTO notifications_subscriptions (id, owner_id, endpoint, p256dh, auth)
      VALUES (:id, :owner, :endpoint, :p256dh, :auth)
      ON CONFLICT (owner_id, endpoint) DO UPDATE SET p256dh = :p256dh, auth = :auth
      RETURNING id
      """;

  static final String DELETE_SUBSCRIPTION =
      "DELETE FROM notifications_subscriptions WHERE id = :id AND owner_id = :owner";

  static final String DELETE_BY_ID = "DELETE FROM notifications_subscriptions WHERE id = :id";

  static final String ENABLED =
      "SELECT owner_id, local_time, time_zone FROM notifications_preferences WHERE enabled";

  static final String SUBSCRIPTIONS =
      """
      SELECT id, owner_id, endpoint, p256dh, auth FROM notifications_subscriptions
      WHERE owner_id = ANY(CAST(:owners AS uuid[]))
      """;

  private final JdbcClient jdbc;

  JdbcNotificationsRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void savePreferences(UUID ownerId, NotificationPreferences p) {
    jdbc.sql(SAVE_PREFERENCES)
        .param("owner", ownerId)
        .param("localTime", Time.valueOf(p.localTime()))
        .param("zone", p.zone().getId())
        .param("enabled", p.enabled())
        .update();
  }

  @Override
  public UUID saveSubscription(UUID ownerId, String endpoint, String p256dh, String auth) {
    return jdbc.sql(SAVE_SUBSCRIPTION)
        .param("id", UUID.randomUUID())
        .param("owner", ownerId)
        .param("endpoint", endpoint)
        .param("p256dh", p256dh)
        .param("auth", auth)
        .query(UUID.class)
        .single();
  }

  @Override
  public boolean deleteSubscription(UUID ownerId, UUID subscriptionId) {
    return jdbc.sql(DELETE_SUBSCRIPTION)
            .param("id", subscriptionId)
            .param("owner", ownerId)
            .update()
        > 0;
  }

  @Override
  public Map<UUID, NotificationPreferences> enabledPreferences() {
    Map<UUID, NotificationPreferences> result = new HashMap<>();
    jdbc.sql(ENABLED)
        .query((rs, row) ->
            result.put(
                rs.getObject("owner_id", UUID.class),
                new NotificationPreferences(
                    rs.getTime("local_time").toLocalTime(),
                    ZoneId.of(rs.getString("time_zone")),
                    true)))
        .list();
    return result;
  }

  @Override
  public List<PushSubscription> subscriptionsOf(Collection<UUID> ownerIds) {
    return jdbc.sql(SUBSCRIPTIONS)
        .param("owners", ownerIds.toArray(UUID[]::new))
        .query((rs, row) ->
            new PushSubscription(
                rs.getObject("id", UUID.class),
                rs.getObject("owner_id", UUID.class),
                rs.getString("endpoint"),
                rs.getString("p256dh"),
                rs.getString("auth")))
        .list();
  }

  @Override
  public void deleteSubscriptionById(UUID subscriptionId) {
    jdbc.sql(DELETE_BY_ID).param("id", subscriptionId).update();
  }
}
