// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { loadWorkout, openSession, type MatiasDatabase } from "@matias/local-db";
import { ageBand } from "./age";
import type { CoachMark } from "./last-change";
import { weighInDue } from "./weigh-in";
import { localDate, shiftDate, weekStart } from "./workout-text";

type Cause =
  | { kind: "workout"; left: number }
  | { kind: "autoClosed" }
  | { kind: "weighIn" }
  | { kind: "coach"; name: string | null; date: string }
  | { kind: "rejected"; errorId: string | null };
/** `id` es de esta ocasión: el pesaje de la próxima semana es otro aviso. */
export type Notice = Cause & { id: string; read: boolean };
type Marks = Record<string, "read" | "gone">;

const COACH_DAYS = 14;
const KEY = "noticeMarks";
const readMarks = async (db: MatiasDatabase): Promise<Marks> => ((await db.meta.get(KEY))?.value as Marks | undefined) ?? {};

/** Lo que está esperando ahora: se calcula, no se guarda (REQ-NOTICE-1). */
async function causes(db: MatiasDatabase, today: string): Promise<Array<Cause & { id: string }>> {
  const [session, closed, coach, rejected, band] = await Promise.all([openSession(db), db.meta.get("autoClosed"), db.meta.get("coachChange"), db.meta.get("rejected"), ageBand(db, today)]);
  const found: Array<Cause & { id: string }> = [];
  if (session) {
    const exercises = session.routineDayId ? await loadWorkout(db, { today: session.localDate, routineDayId: session.routineDayId, gymId: session.gymId, ageBand: band }) : [];
    found.push({ kind: "workout", id: `workout:${session.id}`, left: exercises.flatMap((e) => e.rows).filter((r) => !r.saved).length });
  }
  const failed = (rejected?.value as Array<{ opId: string; errorId?: string }> | undefined)?.at(-1);
  if (failed) found.push({ kind: "rejected", id: `rejected:${failed.opId}`, errorId: failed.errorId ?? null });
  if (closed) found.push({ kind: "autoClosed", id: `autoClosed:${String(closed.value)}` });
  const change = coach?.value as CoachMark | undefined;
  if (change) {
    const date = localDate(new Date(change.at));
    if (date > shiftDate(today, -COACH_DAYS)) found.push({ kind: "coach", id: `coach:${change.at}`, name: change.name, date });
  }
  // Con el entreno abierto no se pide pesarse (REQ-WEIGH-3).
  if (!session && (await weighInDue(db, today))) found.push({ kind: "weighIn", id: `weighIn:${weekStart(today)}` });
  return found;
}

export async function loadNotices(db: MatiasDatabase, today = localDate()): Promise<Notice[]> {
  const [found, marks] = await Promise.all([causes(db, today), readMarks(db)]);
  return found.filter((n) => marks[n.id] !== "gone").map((n) => ({ ...n, read: marks[n.id] === "read" }));
}

/** Leído o eliminado, solo en este dispositivo (REQ-NOTICE-3). Lo ya resuelto se olvida: la lista nunca crece. */
export async function markNotices(db: MatiasDatabase, ids: string[], mark: "read" | "gone", today = localDate()): Promise<void> {
  const alive = new Set((await causes(db, today)).map((n) => n.id));
  await db.transaction("rw", db.meta, async () => {
    const marks = { ...(await readMarks(db)), ...Object.fromEntries(ids.map((id) => [id, mark])) };
    await db.meta.put({ key: KEY, value: Object.fromEntries(Object.entries(marks).filter(([id]) => alive.has(id))) });
  });
}
