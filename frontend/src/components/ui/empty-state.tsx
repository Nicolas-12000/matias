// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { ReactNode } from "react";
import { RestingMatias } from "./matias";

export function EmptyState({ title, body, asleep, children }: { title: string; body: string; asleep?: boolean; children?: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-[480px] flex-1 flex-col items-center justify-center gap-24 py-32 text-center">
      <RestingMatias asleep={asleep} />
      <div className="flex flex-col gap-8">
        <h2 className="text-title-1">{title}</h2>
        <p className="text-text-muted">{body}</p>
      </div>
      <div className="flex flex-col items-center gap-8">{children}</div>
    </section>
  );
}
