// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import Link from "next/link";
import { AboutCredits } from "@/components/about-credits";
import { Matias } from "@/components/ui/matias";
import { Braid } from "@/components/ui/braid";

const t = es.site;
const wordmark = "font-serif tracking-[0.12em]";
const navLink = "inline-flex min-h-touch items-center text-label text-text-muted hover:text-text";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg">
      <div className="mx-auto flex h-64 max-w-[1200px] items-center gap-32 px-margin">
        <Link href="/" aria-label={`${es.app.name}, ${t.nav.home}`} className={`inline-flex min-h-touch items-center gap-8 text-title-2 ${wordmark}`}><Matias size={40} />{es.app.name}</Link>
        <nav aria-label={t.nav.label} className="ml-auto flex items-center gap-24">
          <Link href="/#how" className={`${navLink} hidden! medium:inline-flex!`}>{t.nav.how}</Link>
          <Link href="/#questions" className={`${navLink} hidden! medium:inline-flex!`}>{t.nav.questions}</Link>
          <Link href="/about" className={`${navLink} hidden! medium:inline-flex!`}>{t.nav.about}</Link>
          <Link href="/app" className="inline-flex min-h-touch items-center rounded-card border border-accent px-16 text-label text-accent hover:bg-surface">{t.nav.open}</Link>
        </nav>
      </div>
    </header>
  );
}

const CROSSINGS = 30;
/** Separador del sitio: la correa de Matías, que se trenza al bajar. */
export const BraidRule = () => <div className="braid-scroll"><Braid groups={[{ id: "rule", done: Array<boolean>(CROSSINGS).fill(true) }]} /></div>;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto grid max-w-[1200px] gap-48 px-margin py-48 expanded:grid-cols-[minmax(0,1fr)_auto] expanded:py-64">
        <div className="flex max-w-[480px] flex-col gap-16">
          <p className={`flex items-center gap-16 text-title-1 ${wordmark}`}><Matias size={64} />{es.app.name}</p>
          <p className="text-text-muted">{t.about.acronym}.</p>
        </div>
        <nav aria-label={t.nav.label} className="grid grid-cols-2 gap-x-48 text-text-muted">
          <Link href="/#how" className={navLink}>{t.nav.how}</Link>
          <Link href="/app" className={navLink}>{t.nav.open}</Link>
          <Link href="/#questions" className={navLink}>{t.nav.questions}</Link>
          <Link href="/about" className={navLink}>{t.nav.about}</Link>
        </nav>
        <div className="border-t border-border pt-24 expanded:col-span-2"><AboutCredits /></div>
      </div>
    </footer>
  );
}
