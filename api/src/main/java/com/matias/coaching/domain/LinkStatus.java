// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.coaching.domain;

public enum LinkStatus {
  /** El entrenador canjeó el código; falta que el entrenado acepte. */
  PENDING,
  ACTIVE,
  /** Rechazado o terminado por cualquiera de los dos. No vuelve atrás: hace falta otro código. */
  REVOKED
}
