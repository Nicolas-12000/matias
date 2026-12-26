// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { GuideList } from "@/components/site/guide-list";
import { reservable } from "@/components/site/reserved-page";
import { siteWidth } from "@/components/site/site-chrome";

const t = es.guides;
export const metadata: Metadata = { title: t.title, description: t.description };

export default reservable(GuidesPage);

function GuidesPage() {
  return (
    <div className={`${siteWidth} grid gap-32 py-48 expanded:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] expanded:gap-64 expanded:py-64`}>
      <div className="flex flex-col gap-12">
        <h1 className="text-display expanded:text-hero">{t.title}</h1>
        <p className="max-w-[44ch] text-text-muted">{t.description}</p>
      </div>
      <GuideList guides={t.items} />
    </div>
  );
}
