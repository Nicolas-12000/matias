// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { Metadata } from "next";
import { CommunityScreen } from "@/components/routines/community-screen";

export const metadata: Metadata = { title: es.routines.community.title };

export default function CommunityPage() {
  return <CommunityScreen />;
}
