// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.application;

import com.matias.sync.domain.OperationResult;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Puerto de las operaciones ya aplicadas (idempotencia por opId). */
public interface AppliedOperationStore {

  Map<UUID, OperationResult> find(UUID ownerId, Collection<UUID> opIds);

  void saveAll(UUID ownerId, List<OperationResult> results);
}
