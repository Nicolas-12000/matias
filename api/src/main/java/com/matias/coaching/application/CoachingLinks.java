// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.application;

import com.matias.coaching.domain.CoachingLink;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Puerto de los vínculos entre cuentas. */
public interface CoachingLinks {

  /** Crea la solicitud, o devuelve el vínculo abierto que ya había entre los dos. */
  CoachingLink request(UUID athleteId, UUID coachId);

  /** Vínculos abiertos (pendientes o activos) de la persona, en los dos papeles. */
  List<CoachingLink> openOf(UUID userId);

  /** El vínculo, en cualquier estado, solo si la persona es parte de él. */
  Optional<CoachingLink> find(UUID linkId, UUID userId);

  void activate(UUID linkId, UUID athleteId, String authorizationVersion);

  void revoke(UUID linkId, UUID endedBy);

  boolean isActive(UUID athleteId, UUID coachId);
}
