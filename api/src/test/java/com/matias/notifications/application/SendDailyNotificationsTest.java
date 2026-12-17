// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.notifications.domain.NotificationPreferences;
import com.matias.notifications.domain.PushSubscription;
import com.matias.routines.api.DayKind;
import com.matias.routines.api.TodayPlanLookup;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class SendDailyNotificationsTest {

  // 11:05 UTC = 06:05 en Bogotá (UTC-5).
  private static final Instant NOW = Instant.parse("2026-12-17T11:05:00Z");

  private final UUID bogota = UUID.randomUUID();
  private final UUID tokyo = UUID.randomUUID();
  private final Map<UUID, NotificationPreferences> prefs = new HashMap<>();
  private final List<PushSubscription> subs = new ArrayList<>();
  private final List<UUID> deleted = new ArrayList<>();
  private final List<UUID> sentTo = new ArrayList<>();
  private final Map<UUID, LocalDate> askedDates = new HashMap<>();
  private PushSender.Result senderResult = PushSender.Result.SENT;

  private final NotificationsRepository repo =
      new NotificationsRepository() {
        public void savePreferences(UUID o, NotificationPreferences p) {}

        public UUID saveSubscription(UUID o, String e, String p, String a) {
          return null;
        }

        public boolean deleteSubscription(UUID o, UUID s) {
          return false;
        }

        public Map<UUID, NotificationPreferences> enabledPreferences() {
          return prefs;
        }

        public List<PushSubscription> subscriptionsOf(Collection<UUID> owners) {
          return subs.stream().filter(s -> owners.contains(s.ownerId())).toList();
        }

        public void deleteSubscriptionById(UUID id) {
          deleted.add(id);
        }
      };

  private final TodayPlanLookup plans =
      dates -> {
        askedDates.putAll(dates);
        Map<UUID, TodayPlanLookup.TodayPlan> result = new HashMap<>();
        dates
            .keySet()
            .forEach(
                o -> result.put(o, new TodayPlanLookup.TodayPlan(DayKind.WORKOUT, "Lower \"B\"")));
        return result;
      };

  private final PushSender sender =
      sub -> {
        sentTo.add(sub.id());
        return senderResult;
      };

  private SendDailyNotifications job() {
    return new SendDailyNotifications(repo, plans, sender, Clock.fixed(NOW, ZoneOffset.UTC));
  }

  private PushSubscription sub(UUID owner) {
    return new PushSubscription(UUID.randomUUID(), owner, "https://fcm.googleapis.com/x", "k", "a");
  }

  private void enable(UUID owner, String zone) {
    prefs.put(owner, new NotificationPreferences(LocalTime.of(6, 0), ZoneId.of(zone), true));
    subs.add(sub(owner));
  }

  @Test
  void onlyThoseWhoseLocalHourMatchesAreNotifiedWithTheirOwnLocalDate() {
    enable(bogota, "America/Bogota");
    enable(tokyo, "Asia/Tokyo");

    job().run();

    assertThat(sentTo).hasSize(1);
    assertThat(askedDates).containsOnlyKeys(bogota);
    assertThat(askedDates.get(bogota)).isEqualTo(LocalDate.of(2026, 12, 17));
  }

  @Test
  void peopleWithoutAPlanAreNotWoken() {
    enable(bogota, "America/Bogota");
    var none = new HashMap<UUID, TodayPlanLookup.TodayPlan>();

    new SendDailyNotifications(repo, owners -> none, sender, Clock.fixed(NOW, ZoneOffset.UTC))
        .run();

    assertThat(sentTo).isEmpty();
  }

  @Test
  void aGoneSubscriptionIsDeleted() {
    enable(bogota, "America/Bogota");
    senderResult = PushSender.Result.GONE;

    job().run();

    assertThat(deleted).containsExactly(subs.getFirst().id());
  }
}
