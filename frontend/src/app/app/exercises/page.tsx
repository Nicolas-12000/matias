// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { ExercisesScreen } from "@/components/exercises/exercises-screen";

export const metadata: Metadata = { title: es.exercises.title };

export default function ExercisesPage() {
  return <ExercisesScreen />;
}
