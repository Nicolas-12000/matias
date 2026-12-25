// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { ReactNode } from "react";
import { siteWidth } from "./site-chrome";

type Section = { id?: string; title: string; body: readonly string[]; action?: ReactNode };

/** Un texto legal: el tema a la izquierda y lo que dice a la derecha. */
export const LegalPage = ({ title, description, version, sections }: { title: string; description: string; version: string; sections: readonly Section[] }) => (
  <article className={`${siteWidth} flex flex-col gap-48 py-48 expanded:py-64`}>
    <div className="flex flex-col gap-16">
      <h1 className="text-display">{title}</h1>
      <p className="max-w-[52ch] text-title-2">{description}</p>
      <p className="text-label font-normal text-text-muted">{version}</p>
    </div>
    <div className="flex flex-col">
      {sections.map((section) => (
        <section key={section.title} id={section.id} className="grid scroll-mt-64 gap-x-64 gap-y-12 border-t border-border py-24 expanded:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <h2 className="text-title-2">{section.title}</h2>
          <div className="flex max-w-[68ch] flex-col gap-12">{section.body.map((line) => <p key={line}>{line}</p>)}{section.action}</div>
        </section>
      ))}
    </div>
  </article>
);
