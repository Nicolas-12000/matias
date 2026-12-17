// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.api;

/** Los demás módulos obtienen el dueño de los datos desde aquí, nunca del cuerpo de la petición. */
public interface CurrentUserProvider {

  CurrentUser current();
}
