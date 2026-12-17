// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.idempotency;

/** Respuesta HTTP guardada para repetirla si llega la misma `Idempotency-Key`. */
public record StoredResponse(int status, String body) {
}
