// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { loadWorkout, openSession, type MatiasDatabase } from "@matias/local-db";
import { weighInDue } from "./weigh-in";
import { localDate } from "./workout-text";

export type Notice = { kind: "workout"; left: number } | { kind: "autoClosed" } | { kind: "weighIn" };

/** Lo que está esperando ahora (REQ-NOTICE-1): se calcula, no se guarda. */
export async function loadNotices(db: MatiasDatabase, today = localDate()): Promise<Notice[]> {
  const session = await openSession(db);
  const notices: Notice[] = [];
  if (session?.routineDayId) {
    const exercises = await loadWorkout(db, { today: session.localDate, routineDayId: session.routineDayId, gymId: session.gymId });
    notices.push({ kind: "workout", left: exercises.flatMap((e) => e.rows).filter((r) => !r.saved).length });
  } else if (session) notices.push({ kind: "workout", left: 0 });
  if (await db.meta.get("autoClosed")) notices.push({ kind: "autoClosed" });
  // Con el entreno abierto no se pide pesarse (REQ-WEIGH-3).
  if (!session && (await weighInDue(db, today))) notices.push({ kind: "weighIn" });
  return notices;
}
