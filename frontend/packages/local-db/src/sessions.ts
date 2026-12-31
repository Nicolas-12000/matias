// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { canReopen, idleClosure } from "@matias/engine";
import type { EntityRow, MatiasDatabase } from "./db";
import { rowData } from "./db";
import { writeEntity } from "./store";

type SessionRow = EntityRow & {
  status: string; startedAt: string; finishedAt: string | null; localDate: string;
  routineDayId: string | null; gymId: string | null; incompleteReason: string | null;
};

const sessions = (db: MatiasDatabase) => db.table<SessionRow, string>("workoutSession");

async function lastSetAt(db: MatiasDatabase, sessionId: string): Promise<string | null> {
  const rows = await db.table<EntityRow, string>("setEntry").where("sessionId").equals(sessionId).toArray();
  // ISO-8601 en UTC con el mismo formato: el orden de texto es el orden de tiempo.
  return rows.reduce<string | null>((latest, r) => (latest === null || String(r.performedAt) > latest ? String(r.performedAt) : latest), null);
}

/** Las aproximaciones no hacen un entreno: sin series de trabajo no cuenta para nada (REQ-WARM-5). */
const hasWorkSet = async (db: MatiasDatabase, sessionId: string): Promise<boolean> =>
  (await db.table<EntityRow, string>("setEntry").where("sessionId").equals(sessionId).filter((r) => !r.isWarmup).count()) > 0;

const update = (db: MatiasDatabase, row: SessionRow, changes: Partial<SessionRow>, opId: string, now: string) =>
  writeEntity(db, { opId, entity: "workoutSession", entityId: row.id, data: { ...rowData(row), ...changes }, now });

/** Cambia una sesión por id; no hace nada si ya no existe. */
export async function updateSession(db: MatiasDatabase, sessionId: string, changes: Partial<SessionRow>, opId: string, now: string): Promise<void> {
  const row = await sessions(db).get(sessionId);
  if (row) await update(db, row, changes, opId, now);
}

export type StartSession = { opId: string; sessionId: string; now: string; localDate: string; routineDayId: string | null; gymId: string | null };

/** Iniciar es categoría A: con una sesión abierta se reutiliza, así un segundo toque no crea otra. */
export async function startSession(db: MatiasDatabase, input: StartSession): Promise<{ session: SessionRow; reused: boolean }> {
  const open = await sessions(db).where("status").equals("IN_PROGRESS").first();
  if (open) return { session: open, reused: true };
  await writeEntity(db, {
    opId: input.opId, entity: "workoutSession", entityId: input.sessionId, now: input.now,
    data: {
      routineDayId: input.routineDayId, gymId: input.gymId, localDate: input.localDate, startedAt: input.now,
      finishedAt: null, status: "IN_PROGRESS", incompleteReason: null,
    },
  });
  return { session: (await sessions(db).get(input.sessionId)) as SessionRow, reused: false };
}

/** Cierre automático aplicado por el cliente (REQ-SESSION-3). Devuelve las sesiones cerradas, para avisar una vez. */
export async function closeIdleSessions(db: MatiasDatabase, now: string, newOpId: () => string): Promise<SessionRow[]> {
  const closed: SessionRow[] = [];
  for (const row of await sessions(db).where("status").equals("IN_PROGRESS").toArray()) {
    const outcome = idleClosure({ status: "IN_PROGRESS", startedAt: row.startedAt, lastSetAt: await lastSetAt(db, row.id) }, now);
    if (!outcome) continue;
    const result = (await hasWorkSet(db, row.id)) ? outcome : { ...outcome, status: "DISCARDED" as const };
    await update(db, row, result, newOpId(), now);
    closed.push({ ...row, ...result });
  }
  return closed;
}

export type FinishOptions = { incomplete: boolean; reason?: "NO_TIME" | "FATIGUE" | "OTHER" };

export async function finishSession(db: MatiasDatabase, sessionId: string, options: FinishOptions, now: string, opId: string): Promise<void> {
  const row = await sessions(db).get(sessionId);
  if (!row || row.status !== "IN_PROGRESS") return;
  const worked = await hasWorkSet(db, sessionId);
  await update(db, row, {
    status: !worked ? "DISCARDED" : options.incomplete ? "INCOMPLETE" : "COMPLETED", finishedAt: now,
    incompleteReason: worked && options.incomplete ? (options.reason ?? null) : null,
  }, opId, now);
}

/** Reabrir (REQ-SESSION-4): conserva la fecha original. Devuelve false si no se puede. */
export async function reopenSession(db: MatiasDatabase, sessionId: string, now: string, opId: string): Promise<boolean> {
  const row = await sessions(db).get(sessionId);
  if (!row) return false;
  const later = await sessions(db).filter((s) => s.id !== row.id && (s.startedAt > row.startedAt || s.status === "IN_PROGRESS")).count();
  const allowed = canReopen({ status: row.status as never, finishedAt: row.finishedAt, lastSetAt: await lastSetAt(db, row.id) }, now, later > 0);
  if (!allowed) return false;
  await update(db, row, { status: "IN_PROGRESS", finishedAt: null, incompleteReason: null }, opId, now);
  return true;
}

const DAY_MS = 86_400_000;

/**
 * Pasa un entreno terminado al día en que de verdad se hizo, con sus series y a la misma hora (REQ-SESSION-8):
 * de ahí salen la racha, las pausas y qué fue antes. No va al futuro ni mueve un entreno abierto.
 * @complexity O(n) en las series del entreno
 */
export function moveSession(db: MatiasDatabase, sessionId: string, date: string, today: string, now: string, newOpId: () => string): Promise<boolean> {
  return db.transaction("rw", sessions(db), db.table("setEntry"), db.outbox, async () => {
    const row = await sessions(db).get(sessionId);
    if (!row || row.status === "IN_PROGRESS" || !(date <= today)) return false;
    const shift = Date.parse(date) - Date.parse(row.localDate);
    if (Number.isNaN(shift)) return false;
    if (shift === 0) return true;
    const moved = (at: string) => new Date(Date.parse(at) + Math.round(shift / DAY_MS) * DAY_MS).toISOString();
    await update(db, row, { localDate: date, startedAt: moved(row.startedAt), finishedAt: row.finishedAt && moved(row.finishedAt) }, newOpId(), now);
    for (const set of await db.table<EntityRow, string>("setEntry").where("sessionId").equals(sessionId).toArray()) {
      await writeEntity(db, { opId: newOpId(), entity: "setEntry", entityId: set.id, now, data: { ...rowData(set), performedAt: moved(String(set.performedAt)) } });
    }
    return true;
  });
}
