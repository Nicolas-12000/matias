// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { MetadataRoute } from "next";
import { INDEXABLE, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!INDEXABLE) return [];
  return ["", "/about", "/changelog", "/guides", ...es.guides.items.map((g) => `/guides/${g.slug}`)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
