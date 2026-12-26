// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors } from "@matias/design-tokens";
import { es } from "@matias/i18n";
import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app", start_url: "/app", scope: "/", display: "standalone", orientation: "portrait", lang: "es", categories: ["fitness", "health"],
    name: es.app.name, short_name: es.app.shortName, description: es.app.description,
    // Sin `theme_color`: Chrome pinta con él la barra de abajo, y el manifest no tiene uno por tema. Sin él, esa barra sigue al teléfono.
    // El fondo es el del menú oscuro, porque algunas versiones lo dejan ver en esa barra (REQ-SITE-8).
    background_color: colors.dark.surface,
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: es.app.nav.today, url: "/app" },
      { name: es.app.nav.progress, url: "/app/progress" },
    ],
  };
}
