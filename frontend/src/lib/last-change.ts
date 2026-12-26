// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { MatiasDatabase } from "@matias/local-db";

export type CoachMark = { name: string | null; at: string };
/** Lo que baja del servidor trae su hora, casi igual a la del cambio: menos que esto es el mismo cambio. */
const SAME_CHANGE_MS = 5_000;

/** El último cambio de la rutina, propio o de un entrenador. `null` si ninguno la ha cambiado. */
export async function lastChange(db: MatiasDatabase): Promise<(CoachMark & { own: boolean }) | null> {
  const coach = (await db.meta.get("coachChange"))?.value as CoachMark | undefined;
  if (!coach) return null;
  const rows = (await Promise.all(["routine", "routineDay", "routineExercise"].map((name) => db.table<{ clientUpdatedAt: string }>(name).toArray()))).flat();
  const latest = rows.reduce((last, r) => Math.max(last, Date.parse(r.clientUpdatedAt)), 0);
  return latest > Date.parse(coach.at) + SAME_CHANGE_MS ? { name: null, at: new Date(latest).toISOString(), own: true } : { ...coach, own: false };
}
