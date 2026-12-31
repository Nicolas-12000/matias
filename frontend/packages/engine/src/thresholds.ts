// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { AgeBand } from "./types";

/** Umbrales del motor: viven aquí y en ningún otro lado (requisitos REQ-ENG). */

/** Escalón por defecto cuando no hay escalera ni salto definido por la persona. */
export const DEFAULT_INCREMENT = 2.5;

/** Aproximaciones (REQ-WARM): % del peso de trabajo × repeticiones, según cuántas series se hacen (0 a 4). */
export const WARMUP_BY_COUNT = [
  [],
  [{ percent: 75, reps: 4 }],
  [{ percent: 50, reps: 8 }, { percent: 75, reps: 3 }],
  [{ percent: 40, reps: 8 }, { percent: 60, reps: 5 }, { percent: 80, reps: 3 }],
  [{ percent: 40, reps: 8 }, { percent: 60, reps: 5 }, { percent: 80, reps: 3 }, { percent: 90, reps: 1 }],
] as const;

/** Entre dos pesos usados en una máquina se supone, como mucho, este salto (REQ-GYM-15). */
export const GAP_MAX_JUMP = 5;

/** Con barra, un trabajo de hasta estas veces la barra vacía es liviano. */
export const WARMUP_LIGHT_BAR_FACTOR = 2;

/** Rangos que topan en estas repeticiones o menos son pesados: suman una serie. */
export const WARMUP_HEAVY_REPS = 5;

/** Cuanto más cerca del peso de trabajo, menos repeticiones: por encima de `over` (fracción), como mucho `reps`. */
export const WARMUP_REP_CAPS = [{ over: 0.75, reps: 3 }, { over: 0.6, reps: 5 }] as const;

/** Descanso automático en segundos (REQ-REST-2): rango pesado, compuesto, lo demás y después de la última aproximación. */
export const REST_SECONDS = { heavy: 180, compound: 120, other: 90, warmup: 60 } as const;

/** Meses entrenando: por debajo del primero, principiante; desde el segundo, avanzado (REQ-SETTINGS-3: ACSM 2009 y Steele 2022). */
export const BEGINNER_MONTHS = 6;
export const ADVANCED_MONTHS = 24;

/** Semanas de una rutina nueva que no cuentan para un estancamiento (REQ-ROUTINE-12). */
export const ADAPTATION_WEEKS = 3;
/** Semanas con la misma rutina desde las que un estancamiento pide variar (REQ-ROUTINE-13). */
export const ROUTINE_REVIEW_WEEKS = 12;

/** Ritmo semanal objetivo del peso por fase, en % del peso (REQ-WEIGH-7 y 8). */
export const PHASE_WEEKLY_PERCENT = {
  // Helms, Aragon y Fitschen (2014), JISSN 11:20.
  CUT: { from: -1, to: -0.5 },
  // Convención de la app.
  MAINTAIN: { from: -0.25, to: 0.25 },
  // Iraki, Fitschen, Espinar y Helms (2019), Sports 7(7):154. Principiante e intermedio.
  BULK: { from: 0.25, to: 0.5 },
} as const;

/** Convención de la app: la fuente (Iraki 2019) solo dice que un avanzado sea "más conservador". */
export const ADVANCED_BULK_WEEKLY_PERCENT = { from: 0.1, to: 0.25 } as const;

/** Ritmo semanal por defecto, en kg (REQ-WEIGH-10; valores del dueño del proyecto). `null`: el rango general. */
export const SEX_WEEKLY_KG = {
  MALE: { cut: 0.45, maintain: null, bulk: { from: 0.2, to: 0.4 } },
  FEMALE: { cut: null, maintain: null, bulk: { from: 0.15, to: 0.3 } },
} as const;
/** Revisiones semanales seguidas por encima del rango antes de decirlo en volumen (REQ-WEIGH-11). */
export const ABOVE_WEEKS = 3;

/** Días como máximo para el ritmo de la fase, y lo mínimo desde que empezó para opinar (REQ-WEIGH-8). */
export const PACE_WINDOW_DAYS = 21;
export const PACE_MIN_ENTRIES = 6;
export const PACE_MIN_SPAN_DAYS = 14;
/** Semanas que mira la proyección. */
export const PACE_PROJECTION_WEEKS = 4;

/** Cada cuántos días lo esperado vuelve a partir del peso real; lo ya pasado no se reescribe. */
export const EXPECTED_REVIEW_DAYS = 28;

/** Margen de agua y comida del día alrededor de lo esperado, en %. */
export const EXPECTED_TOLERANCE_PERCENT = 1;

/** Días sin hacer un ejercicio para tratarlo como vuelta de pausa: la fuerza aguanta unas tres semanas (REQ-AGE). */
export const RETURN_BREAK_DAYS = 21;

/** Desde estos días la fuerza ya pudo bajar: para retomar el peso de antes hay que demostrarla (convención de la app). */
export const LONG_BREAK_DAYS = 28;

/** Peso sugerido al volver de una pausa. */
export const RETURN_LOAD_FACTOR = 0.9;

/** Segundos que se suman por serie en ejercicios por tiempo. */
export const SECONDS_STEP = 5;

/** Sesiones mínimas para hablar de estancamiento. */
export const STALL_MIN_SESSIONS = 3;

/** Pérdida semanal de peso corporal, en % del peso, que se considera rápida. */
export const FAST_LOSS_WEEKLY_PERCENT = 1.0;

/** Semanas seguidas por encima de ese ritmo antes de avisar. */
export const FAST_LOSS_MIN_WEEKS = 2;

/** Caída mediana del 1RM estimado (%) que cuenta como pérdida de fuerza. */
export const STRENGTH_DROP_PERCENT = 5;

/** Ventana, en días, para medir esa caída. */
export const STRENGTH_WINDOW_DAYS = 14;

/** Exponente alométrico de la fuerza relativa ajustada (semejanza geométrica). */
export const ALLOMETRIC_EXPONENT = 0.67;

/** Cambio de fuerza (%) por debajo del cual se considera que se mantuvo. */
export const STRENGTH_STEADY_PERCENT = 1;

/** Días de registros de peso corporal que se miran para calcular el ritmo. */
export const BODY_TREND_WINDOW_DAYS = 42;

/** Registros mínimos de esa ventana para calcular el ritmo. */
export const BODY_TREND_MIN_ENTRIES = 3;
export const BODY_TREND_MIN_SPAN_DAYS = 14;

/** Días del promedio móvil del peso corporal. */
export const BODY_AVERAGE_DAYS = 7;

/** Puntos de series efectivas: músculo primario y secundario. */
export const PRIMARY_SET_WEIGHT = 1;
export const SECONDARY_SET_WEIGHT = 0.5;

/** Reinicio sugerido tras un estancamiento, en % del peso de trabajo (convención de la app). */
export const STALL_RESET_PERCENT = 10;

/** Bajadas en el mismo peso antes de sugerir otro rango o una variante. */
export const STALL_RESETS_BEFORE_CHANGE = 2;

/** Ventana, en días, del estancamiento por tiempo. */
export const STALL_WINDOW_DAYS = 21;

/** Sesiones seguidas con la serie que subió bajo el mínimo para sugerir volver al peso anterior. */
export const FAILED_JUMP_SESSIONS = 2;

/** Sesiones de un ejercicio en que la calibración puede subir más de un escalón. */
export const CALIBRATION_SESSIONS = 3;

/** Fracción del último peso de trabajo que se sugiere en una máquina de otro gimnasio. */
export const NEW_GYM_MACHINE_FACTOR = 0.85;

/** Convenciones de fatiga (no vienen de un estudio; REQ-ENG, ver docs/product/requirements.md). */
export const DROP_EXCESS_POINTS = 15;
export const DROP_BASELINE_SESSIONS = 6;
export const LOW_PERFORMANCE_PERCENT = 5;
export const LOW_PERFORMANCE_BASELINE_SESSIONS = 5;
export const FATIGUE_STALLED_SHARE = 0.35;
/** Contextos mínimos de la semana para hablar de fatiga general: con menos, una proporción no dice nada. */
export const FATIGUE_MIN_CONTEXTS = 3;

/** Parámetros que dependen de la banda de edad y del nivel avanzado (REQ-AGE). */
export type AgeParams = {
  returnLoadFactor: number;
  stallResetPercent: number;
  stallWindowDays: number;
  stallMinSessions: number;
  /** Sube siempre de a una serie por sesión, aunque el salto sea pequeño. */
  gradualIncrease: boolean;
};

const BASE_PARAMS: AgeParams = {
  returnLoadFactor: RETURN_LOAD_FACTOR,
  stallResetPercent: STALL_RESET_PERCENT,
  stallWindowDays: STALL_WINDOW_DAYS,
  stallMinSessions: STALL_MIN_SESSIONS,
  gradualIncrease: false,
};

export const PARAMS_BY_AGE_BAND: Record<AgeBand, AgeParams> = {
  UNDER_18: { ...BASE_PARAMS, gradualIncrease: true },
  UNDER_40: BASE_PARAMS,
  // Con años de entrenamiento se mejora despacio a cualquier edad (Steele 2022). Desde los 40 ya se espera eso o más.
  UNDER_40_ADVANCED: { ...BASE_PARAMS, stallWindowDays: 28, stallMinSessions: 4 },
  // Convención de la app: con los años se progresa más despacio, así que se espera más antes de hablar de
  // estancamiento y se vuelve más liviano de una pausa. Los estudios dan la dirección, no estos números.
  FROM_40: { ...BASE_PARAMS, returnLoadFactor: 0.85, stallWindowDays: 28, stallMinSessions: 4 },
  FROM_60: { ...BASE_PARAMS, returnLoadFactor: 0.8, stallWindowDays: 42, stallMinSessions: 5 },
  // Desde los 70 mantener la fuerza ya es lo esperable en hombres que compiten en fuerza (Latella 2024, REQ-AGE).
  FROM_70: { ...BASE_PARAMS, returnLoadFactor: 0.75, stallWindowDays: 56, stallMinSessions: 6, gradualIncrease: true },
};

/** Años cumplidos a esa fecha. Las dos son `AAAA-MM-DD`: la comparación de texto dice si ya pasó el cumpleaños. */
export const ageOn = (birthDate: string, today: string): number =>
  Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);

/** Banda según la fecha de nacimiento y si el nivel es avanzado. Sin ninguno de los dos, la base. */
export function ageBandOf(birthDate: string | null | undefined, today: string, advanced = false): AgeBand | undefined {
  const adult = advanced ? "UNDER_40_ADVANCED" : "UNDER_40";
  if (birthDate == null) return advanced ? adult : undefined;
  const age = ageOn(birthDate, today);
  return age >= 70 ? "FROM_70" : age >= 60 ? "FROM_60" : age >= 40 ? "FROM_40" : age >= 18 ? adult : "UNDER_18";
}

export function paramsFor(band: AgeBand | undefined): AgeParams {
  return band === undefined ? BASE_PARAMS : PARAMS_BY_AGE_BAND[band];
}

/** Rango de un disco propio («+ Otro»), en la unidad del gimnasio. */
export const MIN_PLATE_WEIGHT = 0.25;
export const MAX_PLATE_WEIGHT = 100;

/** Peso máximo de una barra propia; 0 sirve para máquinas guiadas que se registran sin barra. */
export const MAX_BAR_WEIGHT = 50;

/** Horas sin series nuevas para que el cliente cierre una sesión abierta (REQ-SESSION-3). */
export const SESSION_IDLE_HOURS = 2;
/** Horas desde la última serie durante las que se puede reabrir una sesión cerrada (REQ-SESSION-4). */
export const SESSION_REOPEN_HOURS = 72;
