// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { AboutCredits } from "@/components/about-credits";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-[65ch] p-6">
      <h1 className="mb-4 text-2xl">{es.about.title}</h1>
      <AboutCredits />
    </main>
  );
}
