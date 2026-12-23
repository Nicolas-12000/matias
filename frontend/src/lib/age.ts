// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { ageBandOf, type AgeBand } from "@matias/engine";
import type { MatiasDatabase } from "@matias/local-db";
import { currentAccount } from "./sync-state";

const KEY = "birthYear";

/** El año que se escribe sin cuenta: solo vive en este navegador. */
export const localBirthYear = async (db: MatiasDatabase): Promise<number | null> => ((await db.meta.get(KEY))?.value as number | undefined) ?? null;
export const setLocalBirthYear = (db: MatiasDatabase, year: number | null) => db.meta.put({ key: KEY, value: year });

/** Banda de edad de quien usa la app; sin año de nacimiento, los valores de siempre (REQ-AGE). */
export async function ageBand(db: MatiasDatabase, today: string): Promise<AgeBand | undefined> {
  // Siempre se lee la base: un `await` sin consulta haría que la consulta viva de Dexie dejara de seguir los cambios.
  const local = await localBirthYear(db);
  const account = currentAccount();
  return ageBandOf(account ? account.birthYear : local, today);
}
