// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { AboutCredits } from "@/components/about-credits";
import { Emblem } from "@/components/ui/matias";

export const metadata: Metadata = { title: es.about.title };

export default function AboutPage() {
  return (
    <section className="flex max-w-[640px] flex-col gap-32">
      <h1 className="text-title-1">{es.about.title}</h1>
      <Emblem className="w-full max-w-[280px]" />
      <p className="max-w-[60ch]">{es.about.story}</p>
      <div className="border-t border-border pt-24"><AboutCredits /></div>
    </section>
  );
}
