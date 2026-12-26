// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { PROJECT_LINKS } from "@/lib/project-links";
import { Matias, Wordmark } from "@/components/ui/matias";
import { Braid } from "@/components/ui/braid";
import { RESERVED } from "@/lib/site";
import { SignInLink } from "./session-links";

const t = es.site;
/** Ancho del sitio: aprovecha pantallas grandes sin que las líneas se vuelvan ilegibles. */
export const siteWidth = "mx-auto w-full max-w-[1360px] px-margin";
const navLink = "inline-flex min-h-touch items-center text-label text-text-muted transition-colors duration-[200ms] hover:text-text";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg">
      <div className={`${siteWidth} flex h-64 items-center gap-4 medium:gap-32`}>
        <Link href="/" aria-label={`${es.app.name}, ${t.nav.home}`} className="inline-flex min-h-touch items-center"><Wordmark size={38} className="text-title-2 medium:text-title-1" /></Link>
        {!RESERVED && <nav aria-label={t.nav.label} className="ml-auto flex items-center gap-24">
          <Link href="/#how" className={`${navLink} hidden! expanded:inline-flex!`}>{t.nav.how}</Link>
          <Link href="/#questions" className={`${navLink} hidden! expanded:inline-flex!`}>{t.nav.questions}</Link>
          <Link href="/guides" className={`${navLink} hidden! expanded:inline-flex!`}>{t.nav.guides}</Link>
          <Link href="/about" className={`${navLink} hidden! expanded:inline-flex!`}>{t.nav.about}</Link>
          <SignInLink className={`${navLink} hidden! medium:inline-flex!`} />
          <Link href="/app" className="outlined inline-flex min-h-touch items-center rounded-card border border-accent whitespace-nowrap px-16 text-label text-accent">{t.nav.open}</Link>
        </nav>}
      </div>
    </header>
  );
}

const CROSSINGS = 30;
/** Separador del sitio: la correa de Matías, que se trenza al bajar. */
export const BraidRule = () => <div className="braid-scroll"><Braid groups={[{ id: "rule", done: Array<boolean>(CROSSINGS).fill(true) }]} /></div>;

/** Matías y su nombre completo, letra por letra: el pie se lee como una firma. */
const Acrostic = () => (
  <div className="flex flex-col items-center gap-32 expanded:flex-row expanded:gap-48">
    <Matias size={128} />
    <p className="grid w-full flex-1 grid-cols-3 gap-y-24 medium:grid-cols-6">
      <span className="sr-only">{t.about.acronym}</span>
      {t.footer.letters.map(([letter, word], i) => (
        <span key={i} aria-hidden className="acrostic flex flex-col items-center gap-4 text-center">
          <span className="font-serif text-hero large:text-[96px] large:leading-[96px]">{letter}</span>
          <span className="text-label font-normal text-text-muted">{word}</span>
        </span>
      ))}
    </p>
  </div>
);

// El crédito del autor lo exige la licencia (LICENSE, "Additional Terms"): no se quita ni se cambia.
export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className={`${siteWidth} flex flex-col gap-32 pt-48 pb-24 expanded:gap-48 expanded:pt-64`}>
        <Acrostic />
        <div className="flex flex-col items-center gap-x-32 gap-y-8 border-t border-border pt-16 expanded:flex-row expanded:justify-between">
          <nav aria-label={t.footer.links} className="flex flex-wrap justify-center gap-x-24 expanded:justify-start">
            {!RESERVED && (
              <>
                <Link href="/#how" className={navLink}>{t.nav.how}</Link>
                <Link href="/#questions" className={navLink}>{t.nav.questions}</Link>
                <Link href="/guides" className={navLink}>{t.nav.guides}</Link>
                <Link href="/about" className={navLink}>{t.nav.about}</Link>
                <Link href="/changelog" className={navLink}>{es.changelog.title}</Link>
              </>
            )}
            <Link href="/terms" className={navLink}>{es.terms.link}</Link>
            <Link href="/privacy" className={navLink}>{es.privacy.link}</Link>
            <Link href="/privacy#contact" className={navLink}>{es.privacy.contactTitle}</Link>
            <a href={PROJECT_LINKS.repo} className={navLink}>{es.about.repo}</a>
            <a href={PROJECT_LINKS.commercial} className={navLink}>{es.about.commercial}</a>
          </nav>
          <p className="flex flex-col text-center text-label font-normal text-text-muted expanded:shrink-0 expanded:text-right">
            {es.about.credit}
            <a href={PROJECT_LINKS.license} className="underline decoration-border underline-offset-4 hover:text-text">{es.about.license}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}
