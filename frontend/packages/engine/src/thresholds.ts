// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Umbrales del motor: viven aquí y en ningún otro lado (requisitos REQ-ENG). */

/** Escalón por defecto cuando no hay escalera ni salto definido por la persona. */
export const DEFAULT_INCREMENT = 2.5;

/** Porcentajes y repeticiones de las aproximaciones. */
export const WARMUP_FULL = [
  { percent: 40, reps: 8 },
  { percent: 55, reps: 5 },
  { percent: 70, reps: 3 },
  { percent: 85, reps: 1 },
] as const;

export const WARMUP_SHORT = [
  { percent: 50, reps: 8 },
  { percent: 75, reps: 3 },
] as const;

/** Días sin hacer un ejercicio para tratarlo como vuelta de pausa. */
export const RETURN_BREAK_DAYS = 14;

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
export const BODY_TREND_WINDOW_DAYS = 14;

/** Registros mínimos de esa ventana para calcular el ritmo. */
export const BODY_TREND_MIN_ENTRIES = 7;

/** Días del promedio móvil del peso corporal. */
export const BODY_AVERAGE_DAYS = 7;

/** Puntos de series efectivas: músculo primario y secundario. */
export const PRIMARY_SET_WEIGHT = 1;
export const SECONDARY_SET_WEIGHT = 0.5;

/** Reinicio sugerido tras un estancamiento, en % del peso de trabajo (convención de la app). */
export const STALL_RESET_PERCENT = 10;

/** Ventana, en días, del estancamiento por tiempo. */
export const STALL_WINDOW_DAYS = 21;

/** Sesiones seguidas con la mitad o más de las series bajo el mínimo para sugerir bajar un escalón. */
export const ROLLBACK_SESSIONS = 2;

/** Repeticiones por encima del techo que se piden como máximo cuando el salto es muy grande. */
export const EXTEND_MAX_OVERSHOOT = 2;

/** Parámetros que dependen de la banda de edad (REQ-AGE). Todas las bandas valen lo mismo que la base. */
export type AgeParams = {
  returnLoadFactor: number;
  stallResetPercent: number;
  stallWindowDays: number;
  stallMinSessions: number;
};

const BASE_PARAMS: AgeParams = {
  returnLoadFactor: RETURN_LOAD_FACTOR,
  stallResetPercent: STALL_RESET_PERCENT,
  stallWindowDays: STALL_WINDOW_DAYS,
  stallMinSessions: STALL_MIN_SESSIONS,
};

export const PARAMS_BY_AGE_BAND: Record<"UNDER_40" | "FROM_40" | "FROM_60", AgeParams> = {
  UNDER_40: BASE_PARAMS,
  FROM_40: BASE_PARAMS,
  FROM_60: BASE_PARAMS,
};

export function paramsFor(band: "UNDER_40" | "FROM_40" | "FROM_60" | undefined): AgeParams {
  return band === undefined ? BASE_PARAMS : PARAMS_BY_AGE_BAND[band];
}
