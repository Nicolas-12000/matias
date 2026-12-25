// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/site-chrome";

// Relativa a cada página: `./` es la propia ruta.
export const metadata: Metadata = { alternates: { canonical: "./" }, authors: { name: es.about.author, url: "/about" }, creator: es.about.author };

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-16">{es.site.skip}</a>
      <SiteHeader />
      <main id="content">{children}</main>
      <SiteFooter />
    </div>
  );
}
