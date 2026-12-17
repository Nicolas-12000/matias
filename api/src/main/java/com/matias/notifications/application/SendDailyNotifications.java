// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.application;

import com.matias.notifications.domain.NotificationPreferences;
import com.matias.notifications.domain.PushSubscription;
import com.matias.routines.api.TodayPlanLookup;
import com.matias.shared.jobs.ScheduledJob;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Aviso diario ("hoy toca…" u "hoy descansas"). Corre cada hora y avisa solo a quien tiene esa hora
 * local: unas 720 ejecuciones al mes, dentro de la capa gratuita. Todo en tres consultas, sin
 * consultar persona por persona. El aviso viaja sin carga útil: el texto lo arma la web con sus
 * datos locales y su catálogo de mensajes (ADR-015).
 */
@Service
public class SendDailyNotifications implements ScheduledJob {

  private static final Logger log = LoggerFactory.getLogger(SendDailyNotifications.class);

  private final NotificationsRepository repository;

  private final TodayPlanLookup plans;

  private final PushSender sender;

  private final Clock clock;

  @org.springframework.beans.factory.annotation.Autowired
  SendDailyNotifications(
      NotificationsRepository repository, TodayPlanLookup plans, PushSender sender) {
    this(repository, plans, sender, Clock.systemUTC());
  }

  SendDailyNotifications(
      NotificationsRepository repository, TodayPlanLookup plans, PushSender sender, Clock clock) {
    this.repository = repository;
    this.plans = plans;
    this.sender = sender;
    this.clock = clock;
  }

  @Override
  public String name() {
    return "daily-notifications";
  }

  @Override
  public void run() {
    Instant now = clock.instant();
    Map<UUID, LocalDate> due = new HashMap<>();
    repository
        .enabledPreferences()
        .forEach((owner, prefs) -> {
          if (isDue(prefs, now)) {
            due.put(owner, now.atZone(prefs.zone()).toLocalDate());
          }
        });
    if (due.isEmpty()) {
      return;
    }
    Map<UUID, TodayPlanLookup.TodayPlan> todays = plans.plansFor(due);
    List<PushSubscription> subscriptions = repository.subscriptionsOf(due.keySet());
    int sent = 0;
    for (PushSubscription sub : subscriptions) {
      if (todays.get(sub.ownerId()) == null) {
        continue;
      }
      switch (sender.send(sub)) {
        case SENT -> sent++;
        case GONE -> repository.deleteSubscriptionById(sub.id());
        case FAILED -> log.warn("Push failed for subscription {}", sub.id());
      }
    }
    log.info("Daily notifications: due={} sent={}", due.size(), sent);
  }

  /** Es la hora de avisar: la hora local de la persona coincide con la elegida (minutos aparte). */
  static boolean isDue(NotificationPreferences prefs, Instant now) {
    return now.atZone(prefs.zone()).getHour() == prefs.localTime().getHour();
  }
}
