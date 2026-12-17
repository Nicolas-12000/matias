// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Textos visibles para el usuario (español). Nunca se escriben dentro de los componentes.
export const es = {
  about: {
    title: "Acerca de",
    credit: "M.A.T.I.A.S. — creado por Nicolás Alejandro García Pasmiño",
    repo: "Ver el repositorio",
    license: "PolyForm Noncommercial 1.0.0 con términos de atribución",
    commercial: "Uso comercial",
  },
  // Mensaje al usuario por código de error (AGENTS.md §8). Una prueba del API exige uno por ErrorCode.
  errors: {
    AUTH_TOKEN_EXPIRED:
      "Tu sesión expiró. Vuelve a iniciar sesión; lo que registraste sigue guardado en tu celular.",
    AUTH_FORBIDDEN: "No tienes permiso para hacer esto.",
    RESOURCE_NOT_FOUND: "No encontramos lo que buscabas.",
    ROUTINE_NOT_FOUND: "Esta rutina ya no está disponible.",
    CATALOG_EXERCISE_ARCHIVED: "Este ejercicio ya no está en el catálogo. Elige otro.",
    VALIDATION_FAILED: "Revisa los datos marcados.",
    SYNC_OPERATION_REJECTED: "Uno de tus registros no se pudo guardar. Revísalo.",
    // No se muestra: el cliente reintenta solo.
    SYNC_RETRY_LATER: "Estamos reintentando guardar tus datos.",
    CLIENT_UPDATE_REQUIRED:
      "Hay una versión nueva de la app. Actualízala para seguir sincronizando; tus registros están a salvo.",
    CONSENT_REQUIRED: "Para seguir, acepta la política de tratamiento de datos.",
    IDEMPOTENCY_KEY_REUSED: "Algo no cuadró al guardar. Vuelve a intentarlo.",
    RATE_LIMITED: "Vas muy rápido. Intenta de nuevo en un momento.",
    TEMPORARILY_BLOCKED:
      "Detectamos demasiadas peticiones desde tu sesión. Tus datos están guardados; inténtalo en unos minutos.",
    SERVICE_BUSY: "Estamos con mucha carga. Lo guardamos y lo enviamos en un momento.",
    SERVICE_UNAVAILABLE: "No pudimos conectar ahora. Tus datos están guardados en tu celular.",
    INTERNAL_ERROR: "Algo salió mal de nuestro lado. Código de soporte: {errorId}.",
  },
} as const;
