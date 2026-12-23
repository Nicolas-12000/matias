// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { Emblem } from "@/components/ui/matias";
import { reservable } from "@/components/site/reserved-page";
import { BraidRule, siteWidth } from "@/components/site/site-chrome";

const t = es.site.about;
export const metadata: Metadata = { title: es.site.matias.title, description: t.description };

export default reservable(AboutPage);

function AboutPage() {
  return (
    <article className={`${siteWidth} flex flex-col gap-48 py-48 expanded:py-64`}>
      <div className="grid items-center gap-48 expanded:grid-cols-[minmax(0,1fr)_auto] expanded:gap-64">
        <div className="flex flex-col gap-24">
          <h1 className="max-w-[12ch] text-display expanded:text-hero">{es.site.matias.title}</h1>
          <p className="max-w-[40ch] font-serif text-title-2">{es.about.story}</p>
        </div>
        <Emblem className="mx-auto w-full max-w-[400px] expanded:w-[400px]" />
      </div>
      <BraidRule />
      <dl className="grid gap-32 expanded:grid-cols-2 expanded:gap-64">
        <div className="flex flex-col gap-8 border-t border-text pt-16"><dt className="text-label text-text-muted">{t.name}</dt><dd>{t.acronym}.</dd></div>
        <div className="flex flex-col gap-8 border-t border-text pt-16"><dt className="text-label text-text-muted">{t.made}</dt><dd>{es.about.credit}</dd></div>
      </dl>
    </article>
  );
}
