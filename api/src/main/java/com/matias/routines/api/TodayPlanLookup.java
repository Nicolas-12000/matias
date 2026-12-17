// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.api;

import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

/** Qué toca hoy a cada persona según su rutina activa; lo usa el aviso diario. */
public interface TodayPlanLookup {

  /**
   * Día de la rutina activa. Si la persona no tiene rutina activa o ese día no existe, no hay
   * entrada.
   */
  record TodayPlan(DayKind kind, String title) {}

  /** Una sola consulta para todas las personas (sin N+1). Cada una con su fecha local. */
  Map<UUID, TodayPlan> plansFor(Map<UUID, LocalDate> localDates);
}
