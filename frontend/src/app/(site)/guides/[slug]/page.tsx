// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { Link } from "@/components/ui/link";
import { notFound } from "next/navigation";
import { GuideExample } from "@/components/site/guide-example";
import { GuideList } from "@/components/site/guide-list";
import { JsonLd } from "@/components/site/json-ld";
import { reservable } from "@/components/site/reserved-page";
import { siteWidth } from "@/components/site/site-chrome";
import { SHARE, SITE_URL } from "@/lib/site";

const t = es.guides;
export const dynamicParams = false;
export const generateStaticParams = () => t.items.map(({ slug }) => ({ slug }));

async function find(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  return t.items.find((g) => g.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { title, description } = await find(params);
  return { title, description, openGraph: { ...SHARE, type: "article" } };
}

export default reservable(GuidePage);

async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const guide = await find(params);
  const url = `${SITE_URL}/guides/${guide.slug}`;
  return (
    <div className={`${siteWidth} py-48 expanded:py-64`}>
      <JsonLd data={[
        { "@type": "Article", headline: guide.title, description: guide.description, url, inLanguage: "es", author: { "@type": "Person", name: es.about.author } },
        { "@type": "BreadcrumbList", itemListElement: [{ name: t.title, item: `${SITE_URL}/guides` }, { name: guide.title, item: url }].map((x, i) => ({ "@type": "ListItem", position: i + 1, ...x })) },
      ]} />
      <article className="mx-auto flex max-w-[760px] flex-col gap-48">
        <header className="flex flex-col gap-16">
          <Link href="/guides" className="inline-flex min-h-touch items-center self-start text-label text-accent underline underline-offset-4">{t.title}</Link>
          <h1 className="text-balance text-display expanded:text-hero">{guide.title}</h1>
          <p className="font-serif text-title-2 text-text-muted">{guide.description}</p>
        </header>
        <Prose sections={guide.sections.slice(0, 1)} />
        <section aria-label={t.example}><GuideExample demo={guide.demo} /></section>
        <Prose sections={guide.sections.slice(1)} />
        <Link href="/app" className="braided inline-flex min-h-[56px] items-center self-start rounded-card bg-accent px-32 text-accent-contrast active:opacity-80">{t.open}</Link>
        <aside className="flex flex-col gap-16">
          <h2 className="text-title-1">{t.more}</h2>
          <GuideList guides={t.items.filter((g) => (guide.related as readonly string[]).includes(g.slug))} />
        </aside>
      </article>
    </div>
  );
}

const Prose = ({ sections }: { sections: ReadonlyArray<{ title: string; text: readonly string[] }> }) => (
  <div className="flex flex-col gap-32">
    {sections.map((s) => (
      <section key={s.title} className="flex flex-col gap-12">
        <h2 className="text-title-1">{s.title}</h2>
        {s.text.map((p) => <p key={p} className="max-w-[68ch]">{p}</p>)}
      </section>
    ))}
  </div>
);
