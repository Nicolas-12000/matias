// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.api;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/** Nombre visible de unas cuentas. Quien no tiene nombre o borró su cuenta no aparece. */
public interface AccountNames {

  Map<UUID, String> of(Collection<UUID> userIds);
}
