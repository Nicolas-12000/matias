// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { MatiasDatabase } from "@matias/local-db";

/** Lo que es del dispositivo y no está en la cuenta: sin esto, al volver a entrar reaparece lo ya leído (REQ-NOTICE-3, REQ-WEIGH-4). */
const KEYS = ["noticeMarks", "weighIn"];
const slot = (db: MatiasDatabase) => `${db.name}-choices`;

/** Antes de borrar la base al cerrar sesión. */
export async function keepChoices(db: MatiasDatabase): Promise<void> {
  const rows = (await db.meta.bulkGet(KEYS)).filter((row) => row !== undefined);
  if (rows.length > 0) localStorage.setItem(slot(db), JSON.stringify(rows));
}

export async function restoreChoices(db: MatiasDatabase): Promise<void> {
  const saved = localStorage.getItem(slot(db));
  if (!saved) return;
  await db.meta.bulkPut(JSON.parse(saved) as Array<{ key: string; value: unknown }>);
  localStorage.removeItem(slot(db));
}
