// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { RoutineExerciseConfig, SessionResult } from "./types";

/** Historial sintético para las pruebas de rendimiento: 5 años, unas 40.000 series de un solo ejercicio. */
export const SYNTHETIC_CONFIG: RoutineExerciseConfig = {
  exerciseId: "bench",
  sets: 3,
  repRange: { min: 8, max: 12 },
  setScheme: "STRAIGHT",
  backoffPercent: 10,
  warmupEnabled: true,
  equipmentType: "BARBELL",
  measure: "REPS",
  loadDirection: "ADDED",
  laterality: "BILATERAL",
  bodyweightFactor: null,
};

export const SYNTHETIC_TODAY = "2026-12-17";

export function syntheticHistory(sessions = 13_334): SessionResult[] {
  const end = Date.parse(`${SYNTHETIC_TODAY}T00:00:00Z`);
  return Array.from({ length: sessions }, (_, i) => ({
    // Más reciente primero; una sesión cada 3 horas de calendario equivale a sobrecargar el caso.
    localDate: new Date(end - Math.floor(i / 7) * 86_400_000).toISOString().slice(0, 10),
    sets: [1, 2, 3].map((setNumber) => ({
      setNumber,
      weight: 60 + ((i * 7) % 8) * 2.5,
      reps: 8 + ((i + setNumber) % 5),
    })),
  }));
}
