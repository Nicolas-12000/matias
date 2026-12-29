// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { toKg, type WeightUnit } from "@matias/engine";
import type { Group } from "../exercise-data";

/** Una serie: el ejercicio, el esfuerzo de cada repetición en kg y cuántas repeticiones tuvo. */
export type Mark = { group: Group; exercise: string; effort: number; reps: number };
/** Un punto dentro de un círculo de radio 1. */
export type Dot = { x: number; y: number; r: number; ring: boolean };

/** Grosor de un punto hueco, sobre su radio. */
export const RING = 0.45;
/** En ejercicios por tiempo, estos segundos cuentan como una repetición. */
const SECONDS_PER_REP = 5;
/** Los 10 kg extra hacen que las repeticiones también cuenten sin peso. */
export const effortOf = (set: { weight: number; unit: WeightUnit; reps?: number | null; durationSeconds?: number | null }): Pick<Mark, "effort" | "reps"> =>
  ({ effort: toKg(set.weight, set.unit) + 10, reps: set.reps ?? Math.ceil((set.durationSeconds ?? 0) / SECONDS_PER_REP) });

/** Con menos puntos no se ven las espirales; con más, en un celular se vuelven una mancha. */
export const [MIN_DOTS, MAX_DOTS] = [180, 300];
/** Una vuelta partida en proporción áurea: con ese giro entre punto y punto salen las espirales de Fibonacci de un girasol. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Hasta dónde crece un punto sin tocar a sus vecinos, en un círculo de radio 1 con un solo punto. */
const ROOM = 0.68;
/** Cada ejercicio cambia de trazo con el anterior, o cada serie si solo hay uno: así se ve dónde empieza cada cosa. */
const STYLES = [{ size: 1, ring: false }, { size: 0.96, ring: true }, { size: 0.76, ring: false }, { size: 0.8, ring: true }];

/** Un número entre 0 y 1 que depende solo del texto (FNV-1a). */
function own(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0) / 0xffffffff;
}

/** Una almohadilla: centro, medio ancho, medio alto, giro y cuánto se angosta arriba. */
type Pad = { x: number; y: number; w: number; h: number; turn: number; taper: number };
/** El entreno es la nariz, un círculo; todo lo entrenado es la pata: primero la almohadilla grande y luego los dedos. */
const SHAPES = {
  nose: [{ x: 0, y: 0, w: 1, h: 1, turn: 0, taper: 0 }],
  paw: [
    { x: 0, y: 0.45, w: 0.58, h: 0.46, turn: 0, taper: 0.22 },
    { x: -0.73, y: -0.13, w: 0.23, h: 0.3, turn: -0.36, taper: 0 }, { x: -0.28, y: -0.6, w: 0.26, h: 0.34, turn: -0.1, taper: 0 },
    { x: 0.28, y: -0.6, w: 0.26, h: 0.34, turn: 0.1, taper: 0 }, { x: 0.73, y: -0.13, w: 0.23, h: 0.3, turn: 0.36, taper: 0 },
  ],
} as const satisfies Record<string, readonly Pad[]>;
export type Shape = keyof typeof SHAPES;
/** La pata de cada persona pisa un poco hacia su lado. */
const TILT = 0.3;

/**
 * Los puntos de una Huella, en el orden de `marks`: uno por repetición (varios si hay pocas, repartidos si hay muchas), más grande
 * con más peso. En cada almohadilla van del centro hacia fuera en espiral áurea. `seed` decide el giro de cada persona (REQ-SHARE-2).
 */
export function pawPrint(marks: Mark[], shape: Shape, seed = ""): Dot[] {
  const reps = marks.reduce((sum, m) => sum + m.reps, 0);
  if (reps === 0) return [];
  const count = Math.min(MAX_DOTS, reps * Math.ceil(MIN_DOTS / reps));
  const most = Math.max(...marks.map((m) => m.effort));
  const exercises = [...new Set(marks.map((m) => m.exercise))];
  const pads: readonly Pad[] = SHAPES[shape];
  const area = pads.reduce((sum, p) => sum + p.w * p.h, 0);
  const [start, side, lean] = [own(seed) * 2 * Math.PI, own(`${seed}side`) < 0.5 ? -1 : 1, shape === "paw" ? (own(`${seed}lean`) - 0.5) * TILT : 0];

  let [at, end] = [0, marks[0]!.reps];
  let [pad, from, to] = [0, 0, Math.round((count * pads[0]!.w * pads[0]!.h) / area)];
  let filled = pads[0]!.w * pads[0]!.h;
  return Array.from({ length: count }, (_, i) => {
    while ((i * reps) / count >= end) { at += 1; end += marks[at]!.reps; }
    // Cada almohadilla recibe puntos según su área: así todos quedan igual de juntos.
    while (i >= to && pad < pads.length - 1) { pad += 1; filled += pads[pad]!.w * pads[pad]!.h; from = to; to = Math.round((count * filled) / area); }
    const mark = marks[at]!;
    const { size, ring } = STYLES[(exercises.length > 1 ? exercises.indexOf(mark.exercise) : at) % STYLES.length]!;
    const { x, y, w, h, turn, taper } = pads[pad]!;
    const [far, angle] = [Math.sqrt((i - from + 0.5) / (to - from)), start + side * i * GOLDEN_ANGLE];
    const v = far * Math.sin(angle);
    const wide = w * (1 + taper * v);
    // Lo manda el lado más angosto: ahí es donde los puntos quedan más juntos.
    const room = (ROOM * Math.min(wide, h)) / Math.sqrt(to - from);
    const inPad = rotate((wide - room) * far * Math.cos(angle), (h - room) * v, turn);
    return { ...rotate(x + inPad.x, y + inPad.y, lean), r: room * size * (0.65 + 0.35 * Math.sqrt(mark.effort / most)), ring };
  });
}

function rotate(x: number, y: number, turn: number): { x: number; y: number } {
  return { x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn) };
}
