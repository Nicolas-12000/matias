// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { DEFAULT_PACE, type PacePreferences, type TrainingLevel } from "@matias/engine";
import type { MatiasDatabase } from "@matias/local-db";

// shortcut: solo de este dispositivo (REQ-WEIGH-9 y 10); para sincronizarlo hace falta contrato y migración.
export const pacePreferences = async (db: MatiasDatabase): Promise<PacePreferences> => {
  const [level, pace] = await Promise.all([db.meta.get("trainingLevel"), db.meta.get("weeklyPace")]);
  return { ...DEFAULT_PACE, ...(level && { level: level.value as TrainingLevel }), ...(pace?.value as Pick<PacePreferences, "sex" | "own"> | undefined) };
};
export const setTrainingLevel = (db: MatiasDatabase, level: TrainingLevel) => db.meta.put({ key: "trainingLevel", value: level });
export const setWeeklyPace = (db: MatiasDatabase, pace: Pick<PacePreferences, "sex" | "own">) => db.meta.put({ key: "weeklyPace", value: pace });
