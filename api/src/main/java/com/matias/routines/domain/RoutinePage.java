// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.routines.domain;

import java.util.List;

/** Página de la lista pública. nextCursor es null en la última página. */
public record RoutinePage(List<RoutineSummary> items, String nextCursor) {}
