// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { musclesOf, type ExerciseInput } from "@/lib/exercise-data";
import { call, session } from "./client";
import { AuthError } from "./provider";
import { syncNow } from "./start";

/** Cambia un ejercicio para todas las personas. Quién puede lo decide el servidor; aquí solo llega quien administra. */
export async function updateCatalogExercise(id: string, input: ExerciseInput): Promise<void> {
  const accessToken = await session.token();
  if (!accessToken) throw new AuthError("UNKNOWN");
  await call(`/v1/admin/catalog/exercises/${id}`, { accessToken }, { method: "PATCH", body: JSON.stringify({ name: input.name, muscles: musclesOf(input) }) });
  await syncNow();
}
