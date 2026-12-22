// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Exportación estática: el mismo build sirve en Amplify, Vercel, Cloudflare Pages o S3 (AGENTS.md §11).
  output: "export",
  // El indicador de desarrollo tapaba la barra lateral; en producción no existe.
  devIndicators: { position: "bottom-right" },
  transpilePackages: ["@matias/i18n", "@matias/engine", "@matias/local-db", "@matias/api-client", "@matias/design-tokens"],
  // Sin nonces posibles en un sitio estático: SRI pone un hash en cada script y permite un CSP estricto.
  experimental: { sri: { algorithm: "sha256" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
