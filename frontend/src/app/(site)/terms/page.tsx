// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";

// Mientras sea un borrador no se indexa ni va en el mapa del sitio.
export const metadata: Metadata = { title: es.terms.title, description: es.terms.description, robots: { index: false } };

export default function TermsPage() {
  return <LegalPage {...es.terms} />;
}
