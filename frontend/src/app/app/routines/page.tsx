// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { RoutinesScreen } from "@/components/routines/routines-screen";

export const metadata: Metadata = { title: es.routines.title };

export default function RoutinesPage() {
  return <RoutinesScreen />;
}
