// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { reservable } from "@/components/site/reserved-page";
import { siteWidth } from "@/components/site/site-chrome";
import { formatDate } from "@/lib/workout-text";

const t = es.changelog;
export const metadata: Metadata = { title: t.title, description: t.description };

export default reservable(ChangelogPage);

function ChangelogPage() {
  return (
    <div className={`${siteWidth} grid gap-32 py-48 expanded:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] expanded:gap-64 expanded:py-64`}>
      <div className="flex flex-col gap-12">
        <h1 className="text-display expanded:text-hero">{t.title}</h1>
        <p className="max-w-[44ch] text-text-muted">{t.description}</p>
      </div>
      <ol className="flex flex-col gap-48">
        {t.entries.map((entry) => (
          <li key={entry.date} className="flex flex-col gap-16 border-t border-text pt-16">
            <time dateTime={entry.date} className="text-label text-text-muted">{formatDate(entry.date, "long")}</time>
            <h2 className="text-title-1">{entry.title}</h2>
            <ul className="flex max-w-[68ch] list-disc flex-col gap-8 pl-24 marker:text-text-muted">
              {entry.changes.map((change) => <li key={change}>{change}</li>)}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
