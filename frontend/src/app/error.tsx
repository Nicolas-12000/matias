// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ScreenError } from "@/components/screen-error";

/** Lo que se rompe fuera de una pantalla, como la navegación. */
export default function RootError(props: { error: Error; reset: () => void }) {
  return <main className="flex min-h-dvh flex-col px-margin"><ScreenError {...props} /></main>;
}
