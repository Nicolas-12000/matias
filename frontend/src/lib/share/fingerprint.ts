// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { GROUP_NAMES } from "../exercise-data";

/** Una serie: la parte del cuerpo que trabajó y el ejercicio con que lo hizo. */
export type Mark = { group: (typeof GROUP_NAMES)[number]; exercise: string };

export const MAX_RINGS = 44;
const HOLE = 3;
/** Cuánto se cierra el empujón de cada serie alrededor de su ángulo. */
const FOCUS = 5;
const REST = 0.45;
const PUSH = 1.5;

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
export function fingerprint(marks: Mark[], steps: number, maxRings = MAX_RINGS): number[][] {
  if (marks.length === 0) return [];
  const count = Math.min(marks.length, maxRings);
  const sector = (2 * Math.PI) / GROUP_NAMES.length;
  const rings: number[][] = [];
  let edge = Array.from({ length: steps }, () => HOLE);
  for (let i = 0; i < count; i += 1) {
    const share = marks.slice(Math.floor((i * marks.length) / count), Math.floor(((i + 1) * marks.length) / count));
    const angles = share.map((m) => -Math.PI / 2 + (GROUP_NAMES.indexOf(m.group) + own(m.exercise)) * sector);
    edge = edge.map((radius, s) => {
      const at = (s / steps) * 2 * Math.PI;
      return radius + REST + (PUSH * angles.reduce((sum, a) => sum + Math.exp(FOCUS * (Math.cos(at - a) - 1)), 0)) / angles.length;
    });
    rings.push(edge);
  }
  const widest = Math.max(...edge);
  return rings.map((ring) => ring.map((radius) => radius / widest));
}
