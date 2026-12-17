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
  // Avisos del motor (AGENTS.md §6). Varias versiones por código para que no se repitan; tono cálido, sin culpa.
  alerts: {
    BELOW_RANGE: [
      "Esta serie quedó por debajo del rango. Sin drama: ajusta y sigue.",
      "Quedaste corto de reps en esta serie. Respira y apunta al rango en la siguiente.",
    ],
    MISSING_SETS: [
      "Te faltaron series en este ejercicio. Si hoy no se pudo, la próxima lo completas.",
      "Quedaron series sin hacer. No pasa nada: lo importante es volver.",
    ],
    READY_TO_INCREASE: [
      "Dominaste el rango completo. La próxima vez toca subir de peso.",
      "Rango completo en todas las series. Es hora de subir la carga.",
    ],
    READY_TO_ADD_LOAD: [
      "Ya dominas el rango completo. La próxima vez prueba agregando lastre.",
      "Todas las series en el techo. Puedes empezar a sumar lastre.",
    ],
    STALL: [
      "Llevas unas sesiones sin avanzar. Es normal; descansar bien o cambiar un detalle suele destrabarlo.",
      "Este ejercicio está quieto hace un rato. Dale un buen descanso o varía el estímulo.",
    ],
    STRENGTH_HELD: [
      "Bajando de peso y moviendo lo mismo: tu fuerza relativa está subiendo.",
      "Mantienes tus cargas mientras bajas de peso. Eso también es progreso.",
    ],
    FAST_LOSS_WITH_STRENGTH_DROP: [
      "Estás bajando más de 1 % de tu peso por semana y tu fuerza viene cayendo. Puede valer la pena ir más despacio; si tienes dudas, consúltalo con un profesional.",
      "Tu peso baja rápido y la fuerza lo está notando. Ir un poco más despacio puede ayudarte; ante dudas, habla con un profesional.",
    ],
    RETURNING_AFTER_BREAK: [
      "Hace un tiempo no haces este ejercicio. Hoy arranca un poco más liviano.",
      "Volviste después de una pausa. Empieza suave y recupera el ritmo.",
    ],
    ROLLBACK: [
      "El último salto de peso se sintió grande. Volver un escalón es una buena jugada.",
      "Subir costó más de lo esperado. Regresa al peso anterior y vuelve a intentarlo con calma.",
    ],
    EXTEND_RANGE: [
      "El siguiente salto es grande. Prueba sumar una o dos reps más antes de subir.",
      "Antes de subir de peso, estira un poco el rango de reps y llega más fuerte.",
    ],
    WORSENING: [
      "Tu rendimiento bajó dos sesiones seguidas. Quizá toca descansar más o reiniciar un escalón.",
      "Vienes bajando un poco. Una pausa o un paso atrás ayuda a retomar con fuerza.",
    ],
    STALL_RESET_SUGGESTED: [
      "Llevas varias sesiones sin avanzar. Reiniciar un escalón y volver a subir suele funcionar.",
      "Es momento de un reinicio corto: baja un escalón y vuelve a construir.",
    ],
  },
  // Mensajes de ánimo y de logro (se muestran en estadísticas y al terminar la sesión).
  motivation: {
    STREAK: [
      "¡Vas en racha de {weeks} semanas! Así se construye la constancia.",
      "{weeks} semanas seguidas cumpliendo. Excelente ritmo.",
    ],
    IMPROVED_MONTH: [
      "En el último mes te superaste. Se nota el trabajo.",
      "Este mes subiste tu nivel. Sigue así.",
    ],
    STALLED_REST: [
      "Llevas un tiempo quieto. Prueba descansar un poco o cambiar algo; tu cuerpo lo va a agradecer.",
      "Estancarse le pasa a todo el mundo. Descansa, varía y vuelve con ganas.",
    ],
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
    TEMPORARILY_BLOCKED:
      "Detectamos demasiadas peticiones desde tu sesión. Tus datos están guardados; inténtalo en unos minutos.",
    SERVICE_BUSY: "Estamos con mucha carga. Lo guardamos y lo enviamos en un momento.",
    SERVICE_UNAVAILABLE: "No pudimos conectar ahora. Tus datos están guardados en tu celular.",
    INTERNAL_ERROR: "Algo salió mal de nuestro lado. Código de soporte: {errorId}.",
  },
} as const;
