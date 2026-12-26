// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import com.matias.catalog.api.Muscle;
import java.util.List;
import java.util.UUID;

/** Página de la lista pública. nextCursor es null en la última página. */
public record RoutinePage(List<Item> items, String nextCursor) {

  /** Lo que basta para decidir si abrirla: sus días, cuánto trabajo y para qué músculos. */
  public record Item(
      UUID id,
      String name,
      String author,
      boolean mine,
      List<Day> days,
      int exercises,
      int sets,
      List<Muscle> muscles) {}

  public record Day(int dayOfWeek, String title) {}
}
