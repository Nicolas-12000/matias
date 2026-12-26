// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { DEFAULT_PACE, levelFromTraining, type PacePreferences, type WeeklyKg } from "@matias/engine";
import { readSettings, saveSettings, type MatiasDatabase, type ProfileSettings } from "@matias/local-db";

/** Lo elegido por la persona; si no eligió nivel, el que dice desde cuándo entrena (REQ-SETTINGS-3). */
export const paceOf = (s: ProfileSettings, today: string): PacePreferences => ({
  level: s.level ?? (s.trainingSince ? levelFromTraining(s.trainingSince, today) : DEFAULT_PACE.level),
  sex: s.sex,
  own: { cut: s.cutKg, maintain: s.maintainKg, bulk: s.bulkFromKg !== null && s.bulkToKg !== null ? { from: s.bulkFromKg, to: s.bulkToKg } : null },
});
export const pacePreferences = async (db: MatiasDatabase, today: string): Promise<PacePreferences> => paceOf(await readSettings(db), today);
export const setWeeklyPace = (db: MatiasDatabase, own: WeeklyKg) =>
  saveSettings(db, { cutKg: own.cut, maintainKg: own.maintain, bulkFromKg: own.bulk?.from ?? null, bulkToKg: own.bulk?.to ?? null });
