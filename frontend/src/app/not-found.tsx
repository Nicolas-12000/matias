// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { MatiasAtTheDoor } from "@/components/ui/matias";

const t = es.notFound;
export const metadata: Metadata = { title: t.title };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-24 px-margin py-48 medium:items-center medium:text-center">
      <MatiasAtTheDoor />
      <h1 className="text-display">{t.title}</h1>
      <p className="max-w-[40ch] text-text-muted">{t.body}</p>
      <div className="flex flex-wrap gap-12">
        <Link href="/app" className="braided inline-flex min-h-touch items-center rounded-card bg-accent px-24 text-label text-accent-contrast">{t.app}</Link>
        <Link href="/" className="tap inline-flex min-h-touch items-center rounded-card border border-border px-24 text-label">{t.home}</Link>
      </div>
    </main>
  );
}
