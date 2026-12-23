// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { musclesOf, type ExerciseInput } from "@/lib/exercise-data";
import { call, session } from "./client";
import { AuthError } from "./provider";
import { pullNow } from "./start";

// Quién puede lo decide el servidor en cada llamada; aquí solo llega quien administra.
async function admin(path: string, init: RequestInit): Promise<void> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("OFFLINE");
  await call(`/v1/admin/${path}`, { accessToken }, init);
}

/** Cambia un ejercicio para todas las personas. */
export async function updateCatalogExercise(id: string, input: ExerciseInput): Promise<void> {
  await admin(`catalog/exercises/${id}`, { method: "PATCH", body: JSON.stringify({ name: input.name, muscles: musclesOf(input) }) });
  await pullNow();
}

/** Categoría C (AGENTS.md §7): un reintento con lo mismo usa la misma llave y no crea dos. */
export async function createCatalogExercise(input: ExerciseInput, key: string): Promise<void> {
  const { name, equipmentType, measure, laterality } = input;
  await admin("catalog/exercises", { method: "POST", headers: { "Idempotency-Key": key }, body: JSON.stringify({ name, equipmentType, measure, laterality, loadDirection: "ADDED", muscles: musclesOf(input) }) });
  await pullNow();
}

export async function archiveCatalogExercise(id: string): Promise<void> {
  await admin(`catalog/exercises/${id}/archive`, { method: "POST" });
  await pullNow();
}

export const unpublishRoutine = (id: string): Promise<void> => admin(`routines/${id}/unpublish`, { method: "POST" });
