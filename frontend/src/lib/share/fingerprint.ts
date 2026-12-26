// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { toKg, type WeightUnit } from "@matias/engine";
import { GROUP_NAMES } from "../exercise-data";

/** Una serie: la parte del cuerpo que trabajó, el ejercicio y cuánto movió (kg × repeticiones o segundos). */
export type Mark = { group: (typeof GROUP_NAMES)[number]; exercise: string; load: number };

/** Los 10 kg extra hacen que las repeticiones también cuenten sin peso. */
export const loadOf = (set: { weight: number; unit: WeightUnit; reps?: number | null; durationSeconds?: number | null }) =>
  (toKg(set.weight, set.unit) + 10) * (set.reps ?? set.durationSeconds ?? 0);

export const MAX_RINGS = 44;
const HOLE = 3;
/** Cuánto se cierra el empujón de cada serie alrededor de su ángulo. */
const FOCUS = 5;
const REST = 0.45;
const PUSH = 1.5;
/** La carga con la que una serie empuja a media fuerza. */
const HALF_LOAD = 500;
const WAVE = 0.15;

/** Un número entre -0,5 y 0,5 que depende solo del texto (FNV-1a). */
function own(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return (hash >>> 0) / 0xffffffff - 0.5;
}

/**
 * Los anillos de una Huella, de dentro hacia fuera: el radio (0 a 1) en cada uno de `steps` ángulos. Un anillo por serie, que
 * crece hacia el lado de lo que se trabajó; como cada uno parte del anterior, nunca se cruzan (REQ-SHARE-2).
 */
export function fingerprint(marks: Mark[], steps: number, maxRings = MAX_RINGS, seed = ""): number[][] {
  // La onda propia de cada persona multiplica el crecimiento, que sigue siendo positivo: no cruza anillos.
  const lobes = 2 + Math.floor((own(`lobes${seed}`) + 0.5) * 3);
  const phase = own(seed) * 2 * Math.PI;
  if (marks.length === 0) return [];
  const count = Math.min(marks.length, maxRings);
  const sector = (2 * Math.PI) / GROUP_NAMES.length;
  const rings: number[][] = [];
  let edge = Array.from({ length: steps }, () => HOLE);
  for (let i = 0; i < count; i += 1) {
    const share = marks.slice(Math.floor((i * marks.length) / count), Math.floor(((i + 1) * marks.length) / count));
    const pushes = share.map((m) => ({ angle: -Math.PI / 2 + (GROUP_NAMES.indexOf(m.group) + own(m.exercise)) * sector, force: 0.6 + (0.8 * m.load) / (m.load + HALF_LOAD) }));
    edge = edge.map((radius, s) => {
      const at = (s / steps) * 2 * Math.PI;
      const grow = REST + (PUSH * pushes.reduce((sum, p) => sum + p.force * Math.exp(FOCUS * (Math.cos(at - p.angle) - 1)), 0)) / pushes.length;
      return radius + grow * (1 + WAVE * Math.cos(lobes * at + phase));
    });
    rings.push(edge);
  }
  const widest = Math.max(...edge);
  return rings.map((ring) => ring.map((radius) => radius / widest));
}
