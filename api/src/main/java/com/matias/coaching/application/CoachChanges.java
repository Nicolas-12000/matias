// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.ChangeCursor;
import com.matias.coaching.domain.CoachChange;
import java.util.List;
import java.util.UUID;

/** Puerto de la auditoría de los cambios de los entrenadores. */
public interface CoachChanges {

  void saveAll(UUID athleteId, List<CoachChange> changes);

  /** Del más nuevo al más viejo, después del cursor. */
  List<CoachChange> page(UUID athleteId, ChangeCursor after, int limit);
}
