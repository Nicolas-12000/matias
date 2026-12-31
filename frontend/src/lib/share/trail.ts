// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Una pisada: centro, radio y hacia dónde camina, en radianes (0 es hacia arriba). */
export type Step = { x: number; y: number; radius: number; turn: number };

/** Con más, cada pata sería un puntito: el rastro muestra las últimas semanas y la cifra dice el total. */
export const MAX_STEPS = 16;
const MAX_RADIUS = 150;
/** Cuánto se abre cada pata hacia su lado, en radios. */
const SIDE = 0.7;
/** Entre dos centros, en radios: con menos de 2 se tocarían. */
const APART = 2.1;
const SAMPLES = 60;

/** `steps` pisadas parejas sobre un camino que sube de izquierda a derecha. */
function walk(steps: number, width: number, height: number, radius: number): Step[] {
  const edge = radius * (1 + SIDE);
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => ({
    x: width / 2 - (width / 2 - edge) * Math.cos((Math.PI * i) / SAMPLES),
    y: height - edge - ((height - 2 * edge) * i) / SAMPLES,
  }));
  const far = [0];
  for (let i = 1; i < points.length; i += 1) far.push(far[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y));
  let i = 1;
  return Array.from({ length: steps }, (_, n) => {
    const goal = ((n + 0.5) / steps) * far.at(-1)!;
    while (i < points.length - 1 && far[i]! < goal) i += 1;
    const [a, b] = [points[i - 1]!, points[i]!];
    // El punto exacto y no el de la muestra: dos pisadas en la misma muestra no se separarían nunca.
    const part = (goal - far[i - 1]!) / (far[i]! - far[i - 1]!);
    const turn = Math.atan2(b.x - a.x, a.y - b.y);
    const side = (n % 2 === 0 ? SIDE : -SIDE) * radius;
    return { x: a.x + (b.x - a.x) * part + side * Math.cos(turn), y: a.y + (b.y - a.y) * part + side * Math.sin(turn), radius, turn };
  });
}

function closest(trail: Step[]): number {
  return Math.min(...trail.flatMap((a, i) => trail.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
}

/**
 * El rastro de Matías dentro de una caja: una pisada por semana cumplida, de abajo hacia arriba, lo más grandes que quepan
 * sin tocarse (REQ-SHARE-2).
 * @complexity O(n²) con n ≤ MAX_STEPS pisadas
 */
export function pawTrail(weeks: number, width: number, height: number): Step[] {
  const steps = Math.min(weeks, MAX_STEPS);
  let radius = Math.min(MAX_RADIUS, height / 4);
  let trail = walk(steps, width, height, radius);
  // Más chica, cada pata deja más aire: baja de a poco hasta que ninguna toca a otra.
  while (closest(trail) < APART * radius) { radius *= 0.95; trail = walk(steps, width, height, radius); }
  return trail;
}
