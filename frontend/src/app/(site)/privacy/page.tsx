// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal-page";

const t = es.privacy;
const CONTACT = process.env.NEXT_PUBLIC_PRIVACY_CONTACT;
// Mientras sea un borrador no se indexa ni va en el mapa del sitio.
export const metadata: Metadata = { title: t.title, description: t.description, robots: { index: false } };

export default function PrivacyPage() {
  return <LegalPage {...t} sections={[...t.sections, { title: t.contactTitle, body: [CONTACT ? interpolate(t.contact, { email: CONTACT }) : t.contactPending] }]} />;
}
