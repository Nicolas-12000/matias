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
