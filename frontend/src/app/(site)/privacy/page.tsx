// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import type { Metadata } from "next";
import { siteWidth } from "@/components/site/site-chrome";

const t = es.privacy;
const CONTACT = process.env.NEXT_PUBLIC_PRIVACY_CONTACT;
// Mientras sea un borrador no se indexa ni va en el mapa del sitio.
export const metadata: Metadata = { title: t.title, description: t.description, robots: { index: false } };

export default function PrivacyPage() {
  return (
    <article className={`${siteWidth} flex flex-col gap-48 py-48 expanded:py-64`}>
      <div className="flex flex-col gap-16">
        <h1 className="text-display">{t.title}</h1>
        <p className="max-w-[52ch] text-title-2">{t.description}</p>
        <p className="text-label font-normal text-text-muted">{t.draft}</p>
      </div>
      <div className="flex flex-col">
        {[...t.sections, { title: es.privacy.contactTitle, body: [CONTACT ? interpolate(t.contact, { email: CONTACT }) : t.contactPending] }].map(({ title, body }) => (
          <section key={title} className="grid gap-x-64 gap-y-12 border-t border-border py-24 expanded:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <h2 className="text-title-2">{title}</h2>
            <div className="flex max-w-[68ch] flex-col gap-12">{body.map((line) => <p key={line}>{line}</p>)}</div>
          </section>
        ))}
      </div>
    </article>
  );
}
