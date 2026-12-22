// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { AuthError } from "@/lib/auth/provider";

/** El mensaje del código que respondió el servidor o, si no hubo, el genérico de la pantalla. */
export function errorText(error: unknown, fallback: string): string {
  const code = error instanceof AuthError ? error.api : undefined;
  return (code && es.errors[code as keyof typeof es.errors]) || fallback;
}
