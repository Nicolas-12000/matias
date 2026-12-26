// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { ReactNode } from "react";

export const panelClass = "rounded-card border border-border bg-surface p-16 medium:p-24";

/** La etiqueta dice de qué trata; el título dice la conclusión. */
export function Panel({ about, title, action, className = "", children }: { about: string; title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-label={about} className={`flex min-w-0 flex-col gap-16 ${panelClass} ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-16 gap-y-8">
        <h2 className="text-title-2">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
