// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { ageBandOf, type AgeBand } from "@matias/engine";
import type { MatiasDatabase } from "@matias/local-db";
import { currentAccount } from "./sync-state";
import { pacePreferences } from "./training-level";

const KEY = "birthDate";

/** La fecha que se escribe sin cuenta: solo vive en este navegador. */
export const localBirthDate = async (db: MatiasDatabase): Promise<string | null> => ((await db.meta.get(KEY))?.value as string | undefined) ?? null;
export const setLocalBirthDate = (db: MatiasDatabase, date: string | null) => db.meta.put({ key: KEY, value: date });

/** Banda de edad y nivel de quien usa la app; sin esos datos, los valores de siempre (REQ-AGE). */
export async function ageBand(db: MatiasDatabase, today: string): Promise<AgeBand | undefined> {
  // Siempre se lee la base: un `await` sin consulta haría que la consulta viva de Dexie dejara de seguir los cambios.
  const [local, { level }] = await Promise.all([localBirthDate(db), pacePreferences(db, today)]);
  const account = currentAccount();
  return ageBandOf(account ? account.birthDate : local, today, level === "ADVANCED");
}
