// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { TrainingLevel } from "@matias/engine";
import type { MatiasDatabase } from "@matias/local-db";

// shortcut: solo de este dispositivo (REQ-WEIGH-9); para sincronizarlo hace falta contrato y migración.
export const trainingLevel = async (db: MatiasDatabase): Promise<TrainingLevel> => ((await db.meta.get("trainingLevel"))?.value as TrainingLevel | undefined) ?? "INTERMEDIATE";
export const setTrainingLevel = (db: MatiasDatabase, level: TrainingLevel) => db.meta.put({ key: "trainingLevel", value: level });
