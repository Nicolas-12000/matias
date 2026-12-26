// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import type { ReactNode } from "react";
import { InstallButton } from "@/components/install-button";
import { Emblem } from "@/components/ui/matias";
import { GuideList } from "@/components/site/guide-list";
import { JsonLd } from "@/components/site/json-ld";
import { HuellaDemo } from "@/components/site/huella-demo";
import { HeroDemo } from "@/components/site/hero-demo";
import { ProgressionDemo } from "@/components/site/progression-demo";
import { ProgressDemo } from "@/components/site/progress-demo";
import { reservable } from "@/components/site/reserved-page";
import { BraidRule, siteWidth } from "@/components/site/site-chrome";
import { InviteNote, StartLink } from "@/components/site/session-links";
import { WarmupDemo } from "@/components/site/warmup-demo";
import { WeekGrid } from "@/components/site/week-grid";
import { AUTHOR } from "@/lib/author";
import { SHARE, SITE_URL } from "@/lib/site";

const t = es.site;
export const metadata: Metadata = { title: { absolute: t.title }, description: es.app.description, openGraph: { ...SHARE, ...t.card } };

export default reservable(Home);

function Home() {
  return (
    <>
      <JsonLd data={[
        { "@type": "WebApplication", name: es.app.name, url: SITE_URL, description: es.app.description, applicationCategory: "HealthApplication", operatingSystem: "Web", inLanguage: "es", offers: { "@type": "Offer", price: "0", priceCurrency: "COP" }, author: { "@id": AUTHOR["@id"] } },
        AUTHOR,
        { "@type": "Organization", name: es.app.name, url: SITE_URL, logo: `${SITE_URL}/brand/icon-512.png` },
      ]} />
      <section className={`${siteWidth} grid items-center gap-48 py-48 expanded:min-h-[calc(100dvh-64px)] expanded:grid-cols-2 expanded:gap-64`}>
        <div className="flex flex-col items-start gap-24">
          <h1 className="max-w-[18ch] font-serif text-display expanded:text-hero">{t.hero.title}</h1>
          <p className="max-w-[44ch] text-text-muted expanded:text-title-2 expanded:font-normal">{t.hero.body}</p>
          <div className="flex flex-wrap gap-12"><StartLink /><InstallButton /></div>
          <InviteNote className="max-w-[44ch] text-label font-normal text-text-muted" />
        </div>
        <div className="flex justify-center expanded:justify-end"><HeroDemo /></div>
      </section>

      {/* El botón fijo acompaña en el celular desde aquí hasta el cierre (DESIGN.md §6.5). */}
      <div className="relative">
        <div id="how" className={`${siteWidth} flex scroll-mt-64 flex-col gap-64 pb-64 expanded:gap-[128px] expanded:pb-[128px]`}>
          <BraidRule />
          <section className="flex flex-col gap-32">
            <Copy centered title={t.progression.title} body={t.progression.body} />
            <ProgressionDemo />
          </section>
          <Feature copy={<Copy title={t.warmup.title} body={t.warmup.body} />}><WarmupDemo /></Feature>
          <Feature flip copy={<Copy title={t.week.title} body={t.week.body} />}><WeekGrid /></Feature>
          {/* A lo ancho: así la tarjeta se reparte igual que en la app. */}
          <section className="flex flex-col gap-32">
            <Copy centered title={t.progress.title} body={t.progress.body} />
            <ProgressDemo />
          </section>
          <Feature copy={<Copy title={t.huellas.title} body={t.huellas.body} />}><HuellaDemo /></Feature>

          <section className="flex flex-col gap-32">
            <h2 className="text-title-1 expanded:text-center expanded:text-display">{t.more.title}</h2>
            <dl className="grid gap-24 medium:grid-cols-2 expanded:grid-cols-3 expanded:gap-48">
              {t.more.points.map((point) => (
                <div key={point.title} className="flex flex-col gap-4 border-t border-text pt-16">
                  <dt className="font-medium">{point.title}</dt>
                  <dd className="max-w-[44ch] text-text-muted">{point.body}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="mx-auto flex w-full max-w-[760px] flex-col gap-32">
            <h2 className="text-title-1 expanded:text-center expanded:text-display">{t.guides.title}</h2>
            <GuideList guides={es.guides.items.slice(0, 3)} />
            <Link href="/guides" className="inline-flex min-h-touch items-center self-center text-label text-accent underline underline-offset-4">{t.guides.all}</Link>
          </section>

          <section id="questions" className="mx-auto flex w-full max-w-[760px] scroll-mt-[96px] flex-col gap-32">
            <h2 className="text-title-1 expanded:text-center expanded:text-display">{t.faq.title}</h2>
            <div className="border-b border-border">
              {t.faq.items.map((item, i) => (
                <details key={item.q} name="faq" open={i === 0} className="faq group border-t border-border">
                  <summary className="flex min-h-64 cursor-pointer list-none items-center justify-between gap-16 [&::-webkit-details-marker]:hidden">
                    {item.q}<CaretDown size={20} aria-hidden className="shrink-0 text-text-muted transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="max-w-[60ch] pb-24 text-text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="flex flex-col items-center gap-16 text-center">
            <BraidRule />
            <Emblem className="w-full max-w-[160px]" />
            <h2 className="text-title-1">{t.matias.question}</h2>
            <p className="text-text-muted">{t.matias.body}</p>
            <Link href="/about" className="tap inline-flex min-h-touch items-center rounded-card border border-border px-24 text-label">{t.matias.link}</Link>
          </section>

          <section className="flex flex-col items-center gap-24 text-center">
            <h2 className="max-w-[20ch] text-title-1 expanded:text-hero">{t.closing.title}</h2>
            <p className="max-w-[44ch] text-balance text-text-muted">{t.closing.body}</p>
            <StartLink className="hidden! expanded:inline-flex!" />
          </section>
        </div>
        <div className="sticky bottom-0 border-t border-border bg-bg px-margin pt-12 pb-[max(12px,env(safe-area-inset-bottom))] expanded:hidden"><StartLink className="w-full" /></div>
      </div>
    </>
  );
}

const Copy = ({ title, body, centered = false }: { title: string; body: string; centered?: boolean }) => (
  <div className={`flex flex-col gap-12 ${centered ? "expanded:items-center expanded:text-center" : ""}`}>
    <h2 className="max-w-[20ch] text-title-1 expanded:text-display">{title}</h2>
    <p className="max-w-[56ch] text-text-muted">{body}</p>
  </div>
);

const Feature = ({ copy, flip = false, children }: { copy: ReactNode; flip?: boolean; children: ReactNode }) => (
  <section className="grid items-center gap-32 expanded:grid-cols-2 expanded:gap-64">
    <div className={flip ? "expanded:order-last" : ""}>{copy}</div>
    {children}
  </section>
);
