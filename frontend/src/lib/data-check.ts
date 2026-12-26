// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, formatNumber } from "@matias/i18n";
import { pendingCount, rejectedRecords, tableName, type MatiasDatabase, type RejectedRecord, type WritableEntity } from "@matias/local-db";
import { formatDate } from "./workout-text";

const t = es.dataCheck;
export type Kind = keyof typeof t.kinds;
const KINDS = Object.keys(t.kinds) as Kind[];
export type RejectedItem = RejectedRecord & { what: string };
export type LocalData = { counts: Record<Kind, number>; pending: number; rejected: RejectedItem[] };

export async function loadLocalData(db: MatiasDatabase): Promise<LocalData> {
  const count = (kind: Kind) => (kind === "personalExercise" ? db.table("exercise").where("scope").equals("PERSONAL").count() : db.table(tableName(kind)).count());
  const [counts, pending, rejected] = await Promise.all([Promise.all(KINDS.map(count)), pendingCount(db), rejectedRecords(db)]);
  const exercises = await db.table<{ id: string; name: string }, string>("exercise").bulkGet(rejected.map((r) => String(r.payload?.exerciseId ?? "")));
  return {
    counts: Object.fromEntries(KINDS.map((kind, i) => [kind, counts[i]])) as Record<Kind, number>, pending,
    // Lo último que falló va primero.
    rejected: rejected.map((r, i) => ({ ...r, what: describe(r, exercises[i]?.name) })).reverse(),
  };
}

export type Comparison = { kind: Kind; here: number; account: number };
/** Solo lo que existe en algún lado: una lista de ceros no dice nada. */
export const compare = (here: LocalData["counts"], account: Record<string, number>): Comparison[] =>
  KINDS.map((kind) => ({ kind, here: here[kind], account: account[kind] ?? 0 })).filter((c) => c.here + c.account > 0);

function describe({ entity, payload }: RejectedRecord, exercise: string | undefined): string {
  if (!entity) return t.rejected.old;
  const value = payload ?? {};
  const kind = t.kinds[entity as Exclude<WritableEntity, "globalExercise">];
  const date = [value.localDate, value.startsOn, value.startedOn, value.performedAt].find((d): d is string => typeof d === "string")?.slice(0, 10);
  const amount = value.weight !== undefined ? `${formatNumber(Number(value.weight))} ${es.app.units[value.unit as "KG" | "LB"]} × ${String(value.reps ?? value.durationSeconds)}`
    : value.weightKg !== undefined ? `${formatNumber(Number(value.weightKg))} ${es.app.units.KG}` : undefined;
  const name = exercise ?? (typeof value.name === "string" ? value.name : typeof value.title === "string" ? value.title : undefined);
  return [kind, name, amount, date && formatDate(date)].filter(Boolean).join(" · ");
}
