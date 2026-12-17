// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.application;

import com.matias.routines.api.TodayPlanLookup;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class TodayPlanService implements TodayPlanLookup {

  private final RoutineRepository repository;

  TodayPlanService(RoutineRepository repository) {
    this.repository = repository;
  }

  @Override
  @Transactional(readOnly = true)
  public Map<UUID, TodayPlan> plansFor(Map<UUID, LocalDate> localDates) {
    return localDates.isEmpty() ? Map.of() : repository.plansFor(localDates);
  }
}
