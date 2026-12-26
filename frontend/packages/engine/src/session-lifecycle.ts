// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { SESSION_IDLE_HOURS, SESSION_REOPEN_HOURS } from "./thresholds";

type Status = "IN_PROGRESS" | "COMPLETED" | "INCOMPLETE" | "AUTO_CLOSED" | "DISCARDED";
const MS_PER_HOUR = 3_600_000;
const hoursBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / MS_PER_HOUR;

/**
 * Cierre automático (REQ-SESSION-3): sin series nuevas en 2 h pasa a AUTO_CLOSED con fin en su última
 * serie; sin ninguna serie, a DISCARDED a las 2 h de iniciada. Devuelve null si sigue abierta.
 * Las aproximaciones marcadas cuentan como series: son actividad registrada.
 */
export function idleClosure(
  session: { status: Status; startedAt: string; lastSetAt: string | null },
  now: string,
): { status: "AUTO_CLOSED" | "DISCARDED"; finishedAt: string } | null {
  if (session.status !== "IN_PROGRESS") return null;
  const lastActivity = session.lastSetAt ?? session.startedAt;
  if (hoursBetween(lastActivity, now) < SESSION_IDLE_HOURS) return null;
  return session.lastSetAt === null
    ? { status: "DISCARDED", finishedAt: session.startedAt }
    : { status: "AUTO_CLOSED", finishedAt: session.lastSetAt };
}

/**
 * Reabrir (REQ-SESSION-4): solo AUTO_CLOSED o INCOMPLETE, hasta 72 h desde su última serie
 * (o desde el cierre si no tiene series) y mientras no haya empezado otra sesión después.
 */
export function canReopen(
  session: { status: Status; finishedAt: string | null; lastSetAt: string | null },
  now: string,
  startedAnotherSince: boolean,
): boolean {
  if (session.status !== "AUTO_CLOSED" && session.status !== "INCOMPLETE") return false;
  if (startedAnotherSince) return false;
  const reference = session.lastSetAt ?? session.finishedAt;
  return reference !== null && hoursBetween(reference, now) <= SESSION_REOPEN_HOURS;
}
