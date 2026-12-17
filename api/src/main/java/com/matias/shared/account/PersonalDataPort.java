// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.account;

import java.util.List;
import java.util.UUID;

/**
 * Cada módulo con datos de una persona lo implementa. Exportar y borrar la cuenta recorren todos
 * los puertos: un módulo nuevo queda incluido solo (AGENTS.md §4).
 */
public interface PersonalDataPort {

  /** Filas vivas del dueño (sin tombstones ni catálogo global). */
  List<PersonalRow> exportFor(UUID ownerId);

  /** Borra de verdad, no con tombstone: es el derecho de supresión (Ley 1581). */
  void deleteFor(UUID ownerId);
}
