// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { ContactEmail } from "@/components/site/contact-email";
import { LegalPage } from "@/components/site/legal-page";
import { hideEmail } from "@/lib/contact";

const t = es.privacy;
// Sin NEXT_PUBLIC a propósito: así Next nunca lo escribe tal cual en un script.
const CONTACT = process.env.PRIVACY_CONTACT;
// Mientras sea un borrador no se indexa ni va en el mapa del sitio.
export const metadata: Metadata = { title: t.title, description: t.description, robots: { index: false } };

export default function PrivacyPage() {
  const contact = CONTACT ? { body: [t.contact], action: <ContactEmail hidden={hideEmail(CONTACT)} /> } : { body: [t.contactPending] };
  return <LegalPage {...t} sections={[...t.sections, { id: "contact", title: t.contactTitle, ...contact }]} />;
}
