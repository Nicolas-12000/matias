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
