// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { MatiasDatabase } from "@matias/local-db";
import type { Dexie } from "dexie";
import { shiftDate } from "./workout-text";

const EVERY_DAYS = 7;
/** Solo de este dispositivo (REQ-WEIGH-4). */
type Choice = { off: boolean; until: string | null };

/** Solo lo que se lee: el service worker abre la base sin el resto de la app. */
export type Tables = Pick<Dexie, "table">;

const readChoice = async (db: Tables): Promise<Choice> => ((await db.table("meta").get("weighIn"))?.value as Choice | undefined) ?? { off: false, until: null };

export const weighInReminder = async (db: MatiasDatabase): Promise<boolean> => !(await readChoice(db)).off;
export const setWeighInReminder = (db: MatiasDatabase, on: boolean) => db.meta.put({ key: "weighIn", value: { off: !on, until: null } });
export const skipWeighIn = (db: MatiasDatabase, today: string) => db.meta.put({ key: "weighIn", value: { off: false, until: shiftDate(today, EVERY_DAYS) } });

/** Si hoy toca pesarse, con el último peso para no escribirlo de cero; null si no toca (REQ-WEIGH-3). */
export async function weighInDue(db: Tables, today: string): Promise<{ latest: number | null } | null> {
  const [choice, last] = await Promise.all([
    readChoice(db),
    // La llave natural del peso corporal es la fecha.
    db.table<{ localDate: string; weightKg: number }>("bodyWeightEntry").orderBy("naturalKey").last(),
  ]);
  if (choice.off || (choice.until !== null && choice.until > today)) return null;
  return last && last.localDate > shiftDate(today, -EVERY_DAYS) ? null : { latest: last?.weightKg ?? null };
}
