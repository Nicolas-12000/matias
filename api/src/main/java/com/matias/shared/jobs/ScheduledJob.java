// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.jobs;

/**
 * Trabajo programado (AGENTS.md §11): un caso de uso con dos disparadores, la Lambda programada en
 * AWS y {@code POST /internal/jobs/{name}} en cualquier otro lado. Varios módulos pueden compartir
 * un nombre (por ejemplo "cleanup"): se ejecutan todos.
 */
public interface ScheduledJob {

  String name();

  void run();
}
