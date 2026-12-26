// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Fatigue } from "@matias/engine";
import type { MatiasDatabase } from "./db";

/** Los días que alcanza a mirar el motor. Más atrás no cambia ninguna sugerencia. */
const KEEP = 60;
export type CheckIns = Record<string, Fatigue>;

// Solo en este dispositivo (REQ-ENG-9): sin contrato ni escrituras en el servidor.
export const readCheckIns = async (db: MatiasDatabase): Promise<CheckIns> => ((await db.meta.get("checkIns"))?.value as CheckIns | undefined) ?? {};
export const saveCheckIn = (db: MatiasDatabase, date: string, value: Fatigue): Promise<void> =>
  db.transaction("rw", db.meta, async () => {
    const all = Object.entries({ ...(await readCheckIns(db)), [date]: value }).sort(([a], [b]) => (a < b ? -1 : 1));
    await db.meta.put({ key: "checkIns", value: Object.fromEntries(all.slice(-KEEP)) });
  });
export const asksCheckIn = async (db: MatiasDatabase): Promise<boolean> => (await db.meta.get("asksCheckIn"))?.value === true;
export const setAsksCheckIn = (db: MatiasDatabase, on: boolean) => db.meta.put({ key: "asksCheckIn", value: on });
