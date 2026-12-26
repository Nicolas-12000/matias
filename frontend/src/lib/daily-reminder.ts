// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { MatiasDatabase } from "@matias/local-db";

/** El aviso diario de este dispositivo. `id` es su suscripción en el servidor. */
export type DailyReminder = { id: string; localTime: string };
/** El navegador no logró suscribirse a su propio servicio de avisos: no es un fallo nuestro. */
export class PushServiceError extends Error {}
export const DEFAULT_TIME = "06:00";

export const readReminder = async (db: MatiasDatabase): Promise<DailyReminder | null> => ((await db.meta.get("dailyReminder"))?.value as DailyReminder | undefined) ?? null;
export const saveReminder = (db: MatiasDatabase, reminder: DailyReminder | null) => db.meta.put({ key: "dailyReminder", value: reminder });
