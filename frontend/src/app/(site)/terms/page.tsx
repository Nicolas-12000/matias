// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { ContactEmail } from "@/components/site/contact-email";
import { LegalPage } from "@/components/site/legal-page";
import { hideEmail } from "@/lib/contact";

// Sin NEXT_PUBLIC a propósito: así Next nunca lo escribe tal cual en un script.
const CONTACT = process.env.PRIVACY_CONTACT;
// Hasta la revisión legal no se indexa ni va en el mapa del sitio.
export const metadata: Metadata = { title: es.terms.title, description: es.terms.description, robots: { index: false } };

export default function TermsPage() {
  const sections = es.terms.sections.map((section) =>
    CONTACT && "id" in section ? { ...section, action: <ContactEmail hidden={hideEmail(CONTACT)} /> } : section);
  return <LegalPage {...es.terms} sections={sections} />;
}
