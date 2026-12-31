// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { account, dataCheck } from "./account";
import { changelog } from "./changelog";
import { crash, notFound, profile, ownAccount, progress, push } from "./insights";
import { guides } from "./guides";
import { privacy, terms } from "./legal";
import { app, coaching, exercises, gym, admin, people, routines, today } from "./screens";
import { share } from "./share";
import { site } from "./site";

// Textos visibles para el usuario (español). Nunca se escriben dentro de los componentes.
export const es = {
  app,
  account,
  dataCheck,
  privacy,
  terms,
  share,
  site,
  guides,
  changelog,
  today,
  routines,
  exercises,
  gym,
  people,
  coaching,
  progress,
  profile,
  notFound,
  push,
  ownAccount,
  crash,
  admin,
  about: {
    title: "Acerca de",
    story: "Matías me acompañó dieciséis años, y cuando me tocó despedirlo quise que siguiera entrenando conmigo. Así nació esta app, que lleva su nombre y su collar trenzado en el emblema, con un disco de pesas colgando. Esa trenza también te acompaña a ti, y crece un poco con cada serie que registras.",
    author: "Nicolás Alejandro García Pasmiño",
    credit: "M.A.T.I.A.S. — creado por Nicolás Alejandro García Pasmiño",
    repo: "Ver el repositorio",
    licenseLabel: "Licencia",
    license: "PolyForm Noncommercial 1.0.0 con términos de atribución",
    commercial: "Uso comercial",
  },
  // Avisos del motor (AGENTS.md §6). Varias versiones por código para que no se repitan; tono cálido, sin culpa.
  alerts: {
    MISSING_SETS: [
      "Te faltaron series en este ejercicio, pero si hoy no se pudo, la próxima vez lo completas.",
      "Quedaron series sin hacer. Lo que hiciste ya suma, y la próxima vez vas por todas.",
    ],
    READY_TO_INCREASE: [
      "Dominaste el rango completo, así que la próxima vez toca subir de peso.",
      "Completaste el rango en todas las series, así que ya es hora de subir la carga.",
    ],
    READY_TO_ADD_LOAD: [
      "Como ya dominas el rango completo, la próxima vez prueba agregando lastre.",
      "Llegaste al techo en todas las series, así que puedes empezar a sumar lastre.",
    ],
    STALL: [
      "Llevas unas sesiones sin avanzar. Es normal, y descansar bien o cambiar un detalle suele destrabarlo.",
      "Este ejercicio está quieto hace un rato, así que dale un buen descanso o varía el estímulo.",
    ],
    STRENGTH_HELD: [
      "Bajas de peso y mueves lo mismo, así que tu fuerza relativa está subiendo.",
      "Mantienes tus cargas mientras bajas de peso, y eso también es progreso.",
    ],
    FAST_LOSS_WITH_STRENGTH_DROP: [
      "Estás bajando más de 1 % de tu peso por semana y tu fuerza viene cayendo. Puede valer la pena ir más despacio, y si tienes dudas, consúltalo con un profesional.",
      "Tu peso baja rápido y la fuerza lo está notando. Ir un poco más despacio puede ayudarte, y si tienes dudas, habla con un profesional.",
    ],
    RETURNING_AFTER_BREAK: [
      "Como hace un tiempo no haces este ejercicio, hoy arranca un poco más liviano.",
      "Volviste después de una pausa, así que empieza suave mientras recuperas el ritmo.",
    ],
    FAILED_JUMP: [
      "El último salto se sintió grande. Puedes volver al peso anterior o, si prefieres, seguir con el actual.",
      "Subir costó más de lo esperado. Vuelve al peso anterior y, si puedes, busca un salto más chico (un disco fraccionado o una mancuerna intermedia).",
    ],
    WORSENING: [
      "Tu rendimiento bajó dos sesiones seguidas, así que quizá toca descansar más o bajar un escalón.",
      "Vienes bajando un poco, y una pausa o un paso atrás ayuda a retomar con fuerza.",
    ],
    RESET_SUGGESTED: [
      "Llevas varias sesiones sin avanzar, y en ese caso bajar un escalón para volver a subir suele funcionar.",
      "Es momento de un reinicio corto, así que baja un escalón y vuelve a construir desde ahí.",
    ],
    CHANGE_RANGE_OR_VARIANT: [
      "Como ya reiniciaste dos veces y sigues igual, prueba otro rango de repeticiones o una variante del ejercicio.",
      "Este estímulo ya no te mueve, pero cambiar el rango o la variante suele destrabarlo.",
    ],
    HOLD_TODAY: [
      "Hoy rindes por debajo de tu nivel, así que mantén el peso y deja la subida para la próxima sesión.",
      "Hoy no es día de subir, así que repite el peso de siempre y hazlo bien.",
    ],
    DELOAD_SUGGESTED: [
      "Varios ejercicios llevan días sin avanzar, y una semana de descarga puede ayudarte a recuperar.",
      "Tu cuerpo manda señales de cansancio general, así que te vendría bien una semana de descarga.",
    ],
  },
  // Mensajes de ánimo y de logro (se muestran en estadísticas y al terminar la sesión).
  motivation: {
    STREAK: [
      "¡Vas en racha de {weeks} semanas! Así se construye la constancia.",
      "{weeks} semanas seguidas cumpliendo. Excelente ritmo.",
    ],
    IMPROVED_MONTH: [
      "En el último mes te superaste y se nota el trabajo.",
      "Este mes subiste tu nivel, así que sigue por ese camino.",
    ],
    STALLED_REST: [
      "Llevas un tiempo sin moverte de ahí, así que prueba descansar un poco o cambiar algo, que tu cuerpo lo va a agradecer.",
      "Estancarse le pasa a todo el mundo, así que descansa, varía y vuelve con ganas.",
    ],
  },
  // Mensaje al usuario por código de error (AGENTS.md §8). Una prueba del API exige uno por ErrorCode.
  errors: {
    AUTH_TOKEN_EXPIRED:
      "Tu sesión expiró. Vuelve a iniciar sesión, que lo que registraste sigue guardado en tu celular.",
    AUTH_FORBIDDEN: "No tienes permiso para hacer esto.",
    RESOURCE_NOT_FOUND: "No encontramos lo que buscabas.",
    ROUTINE_NOT_FOUND: "Esta rutina ya no está disponible.",
    CATALOG_EXERCISE_ARCHIVED: "Este ejercicio ya no está en el catálogo, así que elige otro.",
    VALIDATION_FAILED: "Revisa los datos marcados.",
    SYNC_OPERATION_REJECTED: "Uno de tus registros no se pudo guardar. Revísalo.",
    // No se muestra: el cliente reintenta solo.
    SYNC_RETRY_LATER: "Estamos reintentando guardar tus datos.",
    CLIENT_UPDATE_REQUIRED:
      "Hay una versión nueva de la app. Actualízala para seguir sincronizando, que tus registros están a salvo.",
    CONSENT_REQUIRED: "Para seguir, acepta la política de tratamiento de datos.",
    USER_ALREADY_EXISTS: "Ya existe una cuenta con ese correo.",
    USER_NOT_FOUND: "No encontramos esa cuenta.",
    USER_DISABLED: "Tu cuenta está desactivada. Habla con quien administra la app.",
    COACH_CODE_INVALID: "Ese código no sirve porque no existe, venció o ya se usó. Pide uno nuevo.",
    COACH_LINK_NOT_ACTIVE: "No tienes acceso a los datos de esta persona.",
    ADMIN_SELF_ACTION_FORBIDDEN: "No puedes hacer esto con tu propia cuenta ni quitar al último administrador.",
    INVITATION_NOT_RESENDABLE: "Esa persona ya entró, así que no hace falta reenviar la invitación.",
    INVITATION_DELIVERY_FAILED: "No pudimos enviar el correo de invitación. Inténtalo más tarde.",
    IDEMPOTENCY_KEY_REUSED: "Algo no cuadró al guardar. Vuelve a intentarlo.",
    TEMPORARILY_BLOCKED:
      "Detectamos demasiadas peticiones desde tu sesión. Tus datos están guardados, así que inténtalo en unos minutos.",
    SERVICE_BUSY: "Estamos con mucha carga, así que lo guardamos y lo enviamos en un momento.",
    SERVICE_UNAVAILABLE: "No pudimos conectar ahora, pero tus datos están guardados en tu celular.",
    INTERNAL_ERROR: "Algo salió mal de nuestro lado. Tu código de soporte es {errorId}.",
  },
} as const;
