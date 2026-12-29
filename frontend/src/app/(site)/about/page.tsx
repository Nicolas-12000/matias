// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { ContactEmail } from "@/components/site/contact-email";
import { JsonLd } from "@/components/site/json-ld";
import { reservable } from "@/components/site/reserved-page";
import { BraidRule, siteWidth } from "@/components/site/site-chrome";
import { Emblem } from "@/components/ui/matias";
import { AUTHOR } from "@/lib/author";
import { hideEmail } from "@/lib/contact";
import { PROJECT_LINKS } from "@/lib/project-links";
import { SHARE } from "@/lib/site";

const t = es.site.about;
const CONTACT = process.env.PRIVACY_CONTACT;
export const metadata: Metadata = { title: { absolute: t.pageTitle }, description: t.description, openGraph: { ...SHARE, type: "profile" } };

export default reservable(AboutPage);

const outlined = "outlined inline-flex min-h-touch items-center rounded-card border border-accent px-16 text-label text-accent";

function AboutPage() {
  return (
    <article className={`${siteWidth} flex flex-col gap-48 py-48 expanded:py-64`}>
      <JsonLd data={[{ "@type": "ProfilePage", mainEntity: { "@id": AUTHOR["@id"] } }, AUTHOR]} />
      <header className="flex flex-col items-start gap-16">
        <p className="text-label text-text-muted">{t.role}</p>
        <h1 className="max-w-[16ch] text-display expanded:text-hero">{es.about.author}</h1>
        <p className="max-w-[52ch] font-serif text-title-2">{t.intro}</p>
      </header>
      <section className="flex flex-col gap-24">
        <h2 className="text-title-1">{t.built}</h2>
        <dl className="grid gap-32 expanded:grid-cols-2 expanded:gap-x-64">
          {t.work.map((item) => (
            <div key={item.title} className="flex flex-col gap-8 border-t border-text pt-16"><dt className="font-medium">{item.title}</dt><dd className="max-w-[52ch] text-text-muted">{item.body}</dd></div>
          ))}
        </dl>
        <p className="text-text-muted"><span className="text-label">{t.skills.title}: </span>{t.skills.body}.</p>
      </section>
      <BraidRule />
      <section className="grid items-center gap-48 expanded:grid-cols-[minmax(0,1fr)_auto] expanded:gap-64">
        <div className="flex flex-col gap-24">
          <h2 className="text-title-1 expanded:text-display">{es.site.matias.title}</h2>
          <p className="max-w-[40ch] font-serif text-title-2">{es.about.story}</p>
          <p className="text-text-muted"><span className="text-label">{t.name}: </span>{t.acronym}.</p>
        </div>
        <Emblem className="mx-auto w-full max-w-[400px] expanded:w-[400px]" />
      </section>
      <section className="flex flex-col gap-16">
        <h2 className="text-title-1">{t.contact}</h2>
        <div className="flex flex-wrap items-center gap-12">
          <a href={PROJECT_LINKS.linkedin} rel="me" className={outlined}>{t.linkedin}</a>
          <a href={PROJECT_LINKS.author} rel="me" className={outlined}>{t.github}</a>
          <a href={PROJECT_LINKS.repo} className={outlined}>{es.about.repo}</a>
          {CONTACT && <ContactEmail hidden={hideEmail(CONTACT)} />}
        </div>
      </section>
      <p className="text-label font-normal text-text-muted">{es.about.credit}</p>
    </article>
  );
}
