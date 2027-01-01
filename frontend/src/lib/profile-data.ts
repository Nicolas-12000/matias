// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { BodyPhase } from "@matias/engine";
import { deleteEntity, newId, writeEntity, type EntityRow, type MatiasDatabase, type WritableEntity } from "@matias/local-db";
import { shiftDate } from "./workout-text";

export type PeriodKind = "deloadPeriod" | "pausePeriod";
export type Period = { id: string; startsOn: string; endsOn: string };
type PhaseRow = { id: string; phase: BodyPhase; startedOn: string; endedOn: string | null };
export type Profile = { phase: PhaseRow | null; weight: { localDate: string; weightKg: number } | null; goalKg: number | null; deload: Period | null; pause: Period | null };

const now = () => new Date().toISOString();
const save = (db: MatiasDatabase, entity: WritableEntity, entityId: string, data: Record<string, unknown>) => writeEntity(db, { opId: newId(), entity, entityId, data, now: now() });
const upcoming = async (db: MatiasDatabase, kind: PeriodKind, today: string) =>
  (await db.table<Period>(kind).toArray()).filter((p) => p.endsOn >= today).sort((a, b) => (a.startsOn < b.startsOn ? -1 : 1))[0] ?? null;

export async function loadProfile(db: MatiasDatabase, today: string): Promise<Profile> {
  const [phases, goal, deload, pause, weights] = await Promise.all([
    db.table<PhaseRow>("bodyPhase").toArray(), db.table<{ targetKg: number }>("weightGoal").toCollection().first(),
    upcoming(db, "deloadPeriod", today), upcoming(db, "pausePeriod", today),
    db.table<{ localDate: string; weightKg: number }>("bodyWeightEntry").toArray(),
  ]);
  return { phase: phases.find((p) => p.endedOn === null) ?? null, weight: weights.reduce<Profile["weight"]>((last, w) => (last && last.localDate >= w.localDate ? last : w), null), goalKg: goal?.targetKg ?? null, deload, pause };
}

/** Como máximo una fase abierta: la anterior termina el día antes. Corregir el mismo día no deja una fase de cero días. */
export function setPhase(db: MatiasDatabase, phase: BodyPhase | null, today: string): Promise<void> {
  return db.transaction("rw", db.table("bodyPhase"), db.outbox, async () => {
    const open = (await db.table<PhaseRow>("bodyPhase").toArray()).find((p) => p.endedOn === null);
    if (open?.phase === phase) return;
    if (open && open.startedOn === today) await deleteEntity(db, { opId: newId(), entity: "bodyPhase", entityId: open.id, now: now() });
    else if (open) await save(db, "bodyPhase", open.id, { phase: open.phase, startedOn: open.startedOn, endedOn: shiftDate(today, -1) });
    if (phase) await save(db, "bodyPhase", newId(), { phase, startedOn: today, endedOn: null });
  });
}

export function setGoal(db: MatiasDatabase, targetKg: number | null): Promise<void> {
  return db.transaction("rw", db.table("weightGoal"), db.outbox, async () => {
    const goal = await db.table<{ id: string }>("weightGoal").toCollection().first();
    if (targetKg !== null) await save(db, "weightGoal", goal?.id ?? newId(), { targetKg });
    else if (goal) await deleteEntity(db, { opId: newId(), entity: "weightGoal", entityId: goal.id, now: now() });
  });
}

/** El motivo de una pausa ya no se pregunta; el contrato aún lo pide y va siempre igual (REQ-PROGRESS-6). */
export const savePeriod = (db: MatiasDatabase, kind: PeriodKind, { id, startsOn, endsOn }: Period): Promise<void> =>
  save(db, kind, id, { startsOn, endsOn, ...(kind === "pausePeriod" && { reason: "OTHER" }) });

/** Todas las pausas, la más reciente primero. */
export const listPauses = async (db: MatiasDatabase): Promise<Period[]> =>
  (await db.table<Period>("pausePeriod").toArray()).sort((a, b) => b.startsOn.localeCompare(a.startsOn));

export const deletePeriod = (db: MatiasDatabase, kind: PeriodKind, id: string): Promise<void> =>
  deleteEntity(db, { opId: newId(), entity: kind, entityId: id, now: now() });

/** Saca un día de sus pausas. En una más larga, los días de antes y de después siguen en pausa. */
export function resumeDay(db: MatiasDatabase, date: string): Promise<void> {
  return db.transaction("rw", db.table("pausePeriod"), db.outbox, async () => {
    const covering = (await listPauses(db)).filter((p) => p.startsOn <= date && date <= p.endsOn);
    for (const { id, startsOn, endsOn } of covering) {
      const before = startsOn < date;
      const after = endsOn > date;
      if (before) await savePeriod(db, "pausePeriod", { id, startsOn, endsOn: shiftDate(date, -1) });
      if (after) await savePeriod(db, "pausePeriod", { id: before ? newId() : id, startsOn: shiftDate(date, 1), endsOn });
      if (!before && !after) await deletePeriod(db, "pausePeriod", id);
    }
  });
}

/** Terminar antes: lo que ya pasó se conserva; si no había empezado, se borra. */
export async function endPeriod(db: MatiasDatabase, kind: PeriodKind, { id, ...period }: Period, today: string): Promise<void> {
  if (period.startsOn >= today) await deletePeriod(db, kind, id);
  else await savePeriod(db, kind, { id, startsOn: period.startsOn, endsOn: shiftDate(today, -1) });
}

const INTERNAL = new Set(["outbox", "meta"]);

/** Todo lo de la persona, tal como está guardado. El catálogo global no es suyo. */
export async function exportData(db: MatiasDatabase): Promise<Record<string, unknown>> {
  const tables = db.tables.filter((t) => !INTERNAL.has(t.name));
  const rows = await Promise.all(tables.map((t) => t.toArray() as Promise<EntityRow[]>));
  return {
    app: "M.A.T.I.A.S.", version: 1, exportedAt: now(),
    data: Object.fromEntries(tables.map((t, i) => [t.name, t.name === "exercise" ? rows[i]!.filter((e) => e.scope === "PERSONAL") : rows[i]])),
  };
}
